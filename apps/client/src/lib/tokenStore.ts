import type { AuthTokens } from '@sumo-ai/shared';
import { ApiError, NetworkError } from '@/lib/api/client';

export type SessionTokens = Pick<AuthTokens, 'accessToken' | 'refreshToken'>;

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
  private readonly requestTokens: (refreshToken: string) => Promise<SessionTokens>;

  constructor(requestTokens: (refreshToken: string) => Promise<SessionTokens>) {
    this.requestTokens = requestTokens;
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
  }

  clear() {
    this.session = null;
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
        this.session = null;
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
        this.session = null;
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
    this.listener?.onRefreshed(session.tokens);
    return tokens.accessToken;
  }
}
