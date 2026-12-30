import type { AuthTokens } from '@sumo-ai/shared';
import { ApiError, NetworkError } from '@/lib/api/client';

export type SessionTokens = Pick<AuthTokens, 'accessToken' | 'refreshToken'>;

// 앱을 꺼도 남는 저장소. 폰은 SecureStore, 웹은 저장하지 않는다 (lib/refreshTokenStorage).
export type RefreshTokenStorage = {
  load: () => Promise<string | null>;
  save: (refreshToken: string) => Promise<void>;
  clear: () => Promise<void>;
};

type Session = {
  tokens: SessionTokens;
  // 이 로그인에서 받은 액세스 토큰들. 다른 사람의 옛 토큰으로 온 갱신 요청을 가려낸다.
  issuedAccessTokens: Set<string>;
  // 진행 중인 갱신. 여럿이 동시에 부르면 같은 결과를 나눠 받는다.
  refreshing: Promise<string | null> | null;
  // 진행 중인 로그아웃. 끝날 때까지 새 갱신은 기다린다.
  signingOut: Promise<void> | null;
};

type Listener = {
  onRefreshed: (tokens: SessionTokens) => void;
  // 리프레시 토큰도 쓸 수 없다. 다시 로그인해야 한다.
  onExpired: () => void;
};

// 지금 로그인의 토큰을 들고 있고, 만료되면 새로 받는다. HTTP 요청과 소켓이 함께 쓴다.
// 리프레시 토큰은 한 번만 쓸 수 있다. 같은 것을 두 번 보내면 서버가 도난으로 보고
// 그 사용자를 모든 기기에서 로그아웃시키므로, 갱신은 반드시 여기서 한 번에 하나만 한다.
export class TokenStore {
  private session: Session | null = null;
  private listener: Listener | null = null;
  // 진행 중인 되살리기. 여럿이 동시에 불러도 저장된 토큰은 한 번만 쓴다.
  private restoring: Promise<string | null> | null = null;
  // 저장소 작업은 부른 순서대로 하나씩 한다. 로그인 직후 로그아웃해도 토큰이 남지 않게 한다.
  private lastWrite: Promise<void> = Promise.resolve();
  private readonly requestTokens: (refreshToken: string) => Promise<SessionTokens>;
  private readonly storage: RefreshTokenStorage;

  constructor(
    requestTokens: (refreshToken: string) => Promise<SessionTokens>,
    storage: RefreshTokenStorage,
  ) {
    this.requestTokens = requestTokens;
    this.storage = storage;
  }

  setListener(listener: Listener | null) {
    this.listener = listener;
  }

  start({ accessToken, refreshToken }: SessionTokens) {
    this.session = {
      tokens: { accessToken, refreshToken },
      issuedAccessTokens: new Set([accessToken]),
      refreshing: null,
      signingOut: null,
    };
    this.write(refreshToken);
  }

  clear() {
    this.session = null;
    this.write(null);
  }

  // 앱을 켤 때: 저장해 둔 리프레시 토큰으로 새 토큰을 받아 로그인을 되살린다. 돌려주는 값은 액세스 토큰.
  // 저장된 것이 없거나 서버가 거절하면 null. 서버에 닿지 못하면 에러를 던지고, 저장된 토큰은 남겨 둔다.
  restore(): Promise<string | null> {
    this.restoring ??= this.requestRestore().finally(() => {
      this.restoring = null;
    });
    return this.restoring;
  }

  getAccessToken(): string | null {
    return this.session?.tokens.accessToken ?? null;
  }

  // staleToken 대신 쓸 새 액세스 토큰. 다시 로그인해야 하거나 그사이 다른 사람으로 바뀌었으면 null.
  // 인터넷이 끊겨서 못 받으면 에러를 던진다. 이때는 로그아웃하지 않는다.
  async refresh(staleToken: string): Promise<string | null> {
    const { session } = this;
    if (!session?.issuedAccessTokens.has(staleToken)) {
      return null;
    }
    // 로그아웃 중이면 결과를 기다린다. 로그아웃됐으면 갱신하지 않고, 인터넷이 끊겨 실패했으면 이어서 갱신한다.
    while (session.signingOut) {
      await session.signingOut.catch(() => null);
    }
    if (this.session !== session) {
      return null;
    }
    // 다른 요청이 이미 새로 받아 두었다
    if (session.tokens.accessToken !== staleToken) {
      return session.tokens.accessToken;
    }
    session.refreshing ??= this.requestNewTokens(session).finally(() => {
      session.refreshing = null;
    });
    return session.refreshing;
  }

  // 가장 새 리프레시 토큰을 revokeToken 으로 폐기하고 로그인을 끝낸다. 갱신 중이면 끝나기를 기다린다.
  // 인터넷이 끊겨 실패하면 에러를 던지고 로그인을 유지한다. 서버가 오류로 답하면 에러를 던지되 로그인은 끝낸다.
  async signOut(revokeToken: (refreshToken: string) => Promise<void>): Promise<void> {
    const { session } = this;
    if (!session) {
      return;
    }
    session.signingOut ??= this.requestSignOut(session, revokeToken).finally(() => {
      session.signingOut = null;
    });
    return session.signingOut;
  }

  // 저장소가 고장 나도 로그인은 계속 쓸 수 있게 에러를 던지지 않는다.
  // 실패하면 한 번 더 한다. 그래도 저장하지 못하면 옛 토큰을 지워서, 앱을 다시 켤 때 이 기기만 로그인하게 한다.
  // 폐기된 토큰이 남으면 다시 켤 때 서버가 도난으로 보고 모든 기기를 로그아웃시킨다.
  private write(refreshToken: string | null) {
    const apply = () =>
      refreshToken === null ? this.storage.clear() : this.storage.save(refreshToken);
    this.lastWrite = this.lastWrite
      .then(() => apply().catch(apply))
      .catch(async (error: unknown) => {
        console.warn('[auth] 로그인 정보를 저장소에 쓰지 못함', error);
        if (refreshToken !== null) {
          await this.storage.clear();
        }
      })
      .catch((error: unknown) => {
        console.warn('[auth] 옛 로그인 정보를 지우지 못함', error);
      });
  }

  private async requestRestore(): Promise<string | null> {
    // 토큰은 이미 받았는데 그 뒤 단계가 실패해 다시 부른 경우
    if (this.session) {
      return this.session.tokens.accessToken;
    }
    let refreshToken: string | null = null;
    try {
      refreshToken = await this.storage.load();
    } catch (error) {
      console.warn('[auth] 저장된 로그인 정보를 읽지 못함', error);
    }
    if (refreshToken === null || this.session) {
      return null;
    }
    const session: Session = {
      tokens: { accessToken: '', refreshToken },
      issuedAccessTokens: new Set(),
      refreshing: null,
      signingOut: null,
    };
    this.session = session;
    try {
      return await this.requestNewTokens(session);
    } catch (error) {
      if (this.session === session) {
        this.session = null;
      }
      throw error;
    }
  }

  private async requestSignOut(
    session: Session,
    revokeToken: (refreshToken: string) => Promise<void>,
  ): Promise<void> {
    // 갱신에 실패했으면 갖고 있던 토큰을 그대로 폐기한다
    await session.refreshing?.catch(() => null);
    if (this.session !== session) {
      return;
    }
    let shouldKeepSession = false;
    try {
      await revokeToken(session.tokens.refreshToken);
    } catch (error) {
      shouldKeepSession = error instanceof NetworkError;
      throw error;
    } finally {
      // 기다리던 갱신이 깨어나기 전에 여기서 바로 비운다. 늦으면 폐기한 토큰으로 갱신하게 된다.
      if (!shouldKeepSession && this.session === session) {
        this.clear();
      }
    }
  }

  private async requestNewTokens(session: Session): Promise<string | null> {
    let tokens: SessionTokens;
    try {
      tokens = await this.requestTokens(session.tokens.refreshToken);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) {
        throw error;
      }
      if (this.session === session) {
        this.clear();
        this.listener?.onExpired();
      }
      return null;
    }
    // 기다리는 사이 로그아웃했거나 다른 사람으로 바뀌었으면 적용하지 않는다
    if (this.session !== session) {
      return null;
    }
    session.tokens = { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
    session.issuedAccessTokens.add(tokens.accessToken);
    // 옛 리프레시 토큰은 이제 쓸 수 없다. 앱이 꺼지기 전에 새것으로 바꿔 둔다.
    this.write(tokens.refreshToken);
    this.listener?.onRefreshed(session.tokens);
    return tokens.accessToken;
  }
}
