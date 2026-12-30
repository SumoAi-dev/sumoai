import { randomInt } from 'node:crypto';
import {
  getNicknameProblem,
  NICKNAME_MAX_LENGTH,
  type AuthTokens,
  type DevUsersResponse,
  normalizeEmail,
  type GoogleLoginResponse,
  type MeResponse,
} from '@sumo-ai/shared';
import { HttpError } from '#common/errors/http-error.util.ts';
import { emailConflict } from '#common/utils/email-conflict.util.ts';
import { toAuthUser } from '#common/utils/auth-user.util.ts';
import { hasAgreedRequiredConsents } from '#common/utils/consent.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type { GoogleAuthProvider, GoogleIdentity, TokenProvider } from '#providers';
import type {
  RefreshTokenRepository,
  TransactionRunner,
  User,
  UserConsentRepository,
  UserRepository,
  UserWithPassword,
} from '#repositories';

const GOOGLE_PROVIDER = 'google';
// 개발용 로그인 목록에 보여 줄 최대 사용자 수
const DEV_USER_LIST_LIMIT = 10;
// 개발용 로그인은 시드 사용자만 대상으로 한다. 시드의 providerUserId 는 seed-1, seed-2 … 이고,
// 진짜 구글 계정은 숫자라서 이 접두사로 시작할 수 없다.
const DEV_USER_PROVIDER_ID_PREFIX = 'seed-';

function isDevUser(user: User): boolean {
  return user.providerUserId?.startsWith(DEV_USER_PROVIDER_ID_PREFIX) ?? false;
}

// 트랜잭션 안에서 쓰는 저장소 메서드
type AuthTransactionRepositories = {
  userRepository: Pick<UserRepository, 'lockActive' | 'findByIdWithPassword'>;
  refreshTokenRepository: Pick<
    RefreshTokenRepository,
    'create' | 'findByTokenHash' | 'revoke' | 'revokeAllForUser'
  >;
};

// 테스트에서 메모리 저장소 · 가짜 검증기를 넣을 수 있게 쓰는 메서드만 받는다.
type Deps = {
  googleAuthProvider: Pick<GoogleAuthProvider, 'verifyIdToken'>;
  tokenProvider: TokenProvider;
  userRepository: Pick<
    UserRepository,
    'findById' | 'findByProvider' | 'findByEmail' | 'create' | 'findActiveSeedUsers'
  >;
  refreshTokenRepository: Pick<RefreshTokenRepository, 'revoke'>;
  userConsentRepository: Pick<UserConsentRepository, 'findAgreedByUserId'>;
  transactionRepository: TransactionRunner<AuthTransactionRepositories>;
};

// 리프레시 트랜잭션의 결과. 트랜잭션 안에서 에러를 던지면 도난 감지의 일괄 폐기까지 되돌려지므로,
// 결과만 돌려주고 커밋한 뒤에 에러를 던진다.
type RefreshResult = { kind: 'issued'; tokens: AuthTokens } | { kind: 'rejected' | 'reused' };

// 폐기한 지 이 시간이 안 된 리프레시 토큰이 다시 오면, 새 토큰 응답을 못 받은 앱이 다시 보낸 것으로 본다.
// 앱은 15초 안에 답이 없으면 요청을 끊으므로, 끊고 다시 보내는 시간까지 넉넉히 잡았다.
const REFRESH_RETRY_GRACE_MS = 60_000;

// 닉네임에 쓸 수 없는 글자 (한글 · 영문 · 숫자가 아닌 것)
const NICKNAME_DISALLOWED_CHARACTERS = /[^가-힣a-zA-Z0-9]/g;

// 가입할 때의 기본 닉네임. 닉네임 규칙(2~10자, 한글 · 영문 · 숫자)에 맞게 다듬는다.
// 구글 이름 → 이메일 @ 앞부분 순서로, 쓸 수 없는 글자를 빼고 10자로 자른다.
// 예) 'Jae Young Kim (YangPa)' → 'JaeYoungKi'. 둘 다 2자가 안 되면 '사용자1234' 처럼 만든다.
function defaultNickname(name: string | null, email: string): string {
  for (const source of [name ?? '', email.split('@')[0] ?? '']) {
    const cleaned = source
      .replace(NICKNAME_DISALLOWED_CHARACTERS, '')
      .slice(0, NICKNAME_MAX_LENGTH);
    if (getNicknameProblem(cleaned) === null) {
      return cleaned;
    }
  }
  return `사용자${randomInt(1000, 10000)}`;
}

function invalidRefreshToken() {
  return new HttpError(401, 'REFRESH_TOKEN_INVALID', '다시 로그인해 주세요.');
}

function userNotFound() {
  return new HttpError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
}

export class AuthService {
  private readonly googleAuthProvider: Deps['googleAuthProvider'];
  private readonly tokenProvider: TokenProvider;
  private readonly userRepository: Deps['userRepository'];
  private readonly refreshTokenRepository: Deps['refreshTokenRepository'];
  private readonly userConsentRepository: Deps['userConsentRepository'];
  private readonly transactionRepository: Deps['transactionRepository'];

  constructor({
    googleAuthProvider,
    tokenProvider,
    userRepository,
    refreshTokenRepository,
    userConsentRepository,
    transactionRepository,
  }: Deps) {
    this.googleAuthProvider = googleAuthProvider;
    this.tokenProvider = tokenProvider;
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
    this.userConsentRepository = userConsentRepository;
    this.transactionRepository = transactionRepository;
  }

  // 구글 ID 토큰 확인 → 사용자 찾기(없으면 가입) → 토큰 발급
  async loginWithGoogle(idToken: string): Promise<GoogleLoginResponse> {
    const identity = await this.googleAuthProvider.verifyIdToken(idToken);
    const user = await this.findOrCreateGoogleUser(identity);
    return this.issueLogin(user);
  }

  // 개발용 로그인 목록. 서버에 DEV_LOGIN_ENABLED=true 일 때만 경로가 있다 (dev-auth.controller.ts).
  async listDevUsers(): Promise<DevUsersResponse> {
    const users = await this.userRepository.findActiveSeedUsers(
      DEV_USER_PROVIDER_ID_PREFIX,
      DEV_USER_LIST_LIMIT,
    );
    return {
      users: users.map((user) => ({
        id: String(user.id),
        nickname: user.nickname ?? '',
        providerUserId: user.providerUserId ?? '',
      })),
    };
  }

  // 개발용 로그인: 구글 확인 없이 그 사용자로 토큰을 준다. 그 뒤(토큰 확인 · 리프레시 · 로그아웃)는 진짜와 같다.
  // 시드 사용자가 아니면 없는 사용자와 똑같이 거절한다. 그래서 진짜 계정이 있는지조차 알 수 없다.
  async loginAsDevUser(userId: string): Promise<GoogleLoginResponse> {
    const user = await this.userRepository.findById(parseUserId(userId));
    if (!user || user.deletedAt !== null || !isDevUser(user)) {
      throw userNotFound();
    }
    if (user.suspendedAt !== null) {
      throw new HttpError(403, 'ACCOUNT_SUSPENDED', '이용이 정지된 계정입니다.');
    }
    return this.issueLogin(user);
  }

  // 리프레시 토큰으로 새 토큰을 받는다. 쓴 토큰은 폐기하고 새것을 준다(회전).
  // 이미 폐기된 토큰이 다시 오면 누군가 복사해 간 것으로 보고, 이 사용자의 토큰을 모두 폐기한다(도난 감지).
  // 다만 방금 폐기한 토큰이면(REFRESH_RETRY_GRACE_MS) 거절만 하고 다른 기기의 로그인은 그대로 둔다.
  // 모든 단계를 한 트랜잭션에서, 사용자 줄을 잠근 채로 한다. 그래서
  // - 옛 토큰 폐기와 새 토큰 저장이 함께 성공하거나 함께 취소된다.
  // - 같은 사용자의 회전 · 도난 감지 · 탈퇴가 동시에 와도 하나씩 처리되어, 일괄 폐기 뒤에 새 토큰이 살아남지 않는다.
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const tokenHash = this.tokenProvider.hashRefreshToken(refreshToken);

    const result = await this.transactionRepository.run<RefreshResult>(
      async ({ userRepository, refreshTokenRepository }) => {
        const record = await refreshTokenRepository.findByTokenHash(tokenHash);
        if (!record) {
          return { kind: 'rejected' };
        }

        const lockedUser = await userRepository.lockActive(record.userId);
        const user = lockedUser && (await userRepository.findByIdWithPassword(lockedUser.id));
        if (!user || user.suspendedAt !== null) {
          return { kind: 'rejected' };
        }

        // 잠금을 기다리는 동안 다른 요청이 바꿨을 수 있으니, 잠근 뒤에 다시 읽는다.
        const current = await refreshTokenRepository.findByTokenHash(tokenHash);
        if (!current) {
          return { kind: 'rejected' };
        }

        if (current.revokedAt !== null) {
          if (Date.now() - current.revokedAt.getTime() <= REFRESH_RETRY_GRACE_MS) {
            return { kind: 'rejected' };
          }
          await refreshTokenRepository.revokeAllForUser(user.id);
          return { kind: 'reused' };
        }

        if (current.expiresAt.getTime() <= Date.now()) {
          await refreshTokenRepository.revoke(tokenHash);
          return { kind: 'rejected' };
        }

        await refreshTokenRepository.revoke(tokenHash);
        const tokens = await this.createTokens(refreshTokenRepository, user);
        return { kind: 'issued', tokens };
      },
    );

    if (result.kind === 'reused') {
      console.warn('[auth] 폐기된 리프레시 토큰이 다시 쓰였다. 그 사용자의 토큰을 모두 폐기했다.');
    }
    if (result.kind !== 'issued') {
      throw invalidRefreshToken();
    }
    return result.tokens;
  }

  // 이 기기의 리프레시 토큰을 폐기한다. 액세스 토큰은 만료될 때까지 남지만 짧게 살아서 괜찮다.
  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.tokenProvider.hashRefreshToken(refreshToken);
    await this.refreshTokenRepository.revoke(tokenHash);
  }

  async getMe(userId: string): Promise<MeResponse> {
    const user = await this.userRepository.findById(parseUserId(userId));
    if (!user || user.deletedAt !== null) {
      throw userNotFound();
    }
    if (user.suspendedAt !== null) {
      throw new HttpError(403, 'ACCOUNT_SUSPENDED', '이용이 정지된 계정입니다.');
    }
    return { user: toAuthUser(user), hasAgreedTerms: await this.hasAgreedTerms(user.id) };
  }

  // 같은 구글 계정으로 처음 로그인하는 요청이 동시에 오면, 두 요청 모두 "없음"을 보고 가입을 시도한다.
  // (provider, providerUserId) 는 중복 불가라 한쪽은 실패하는데, 그때 먼저 가입된 사용자를 다시 찾아 쓴다.
  // 한 이메일은 한 계정만 쓴다. 다른 계정이 이미 쓰는 이메일이면 합치거나 새로 만들지 않고 409 로 알린다.
  private async findOrCreateGoogleUser(identity: GoogleIdentity): Promise<User> {
    const existing = await this.userRepository.findByProvider(GOOGLE_PROVIDER, identity.googleSub);
    if (existing) {
      return existing;
    }

    const email = normalizeEmail(identity.email);
    const emailOwner = await this.userRepository.findByEmail(email);
    // 같은 구글 계정이면 위에서 찾은 직후에 동시에 온 요청이 가입한 것이라 그대로 쓴다
    if (emailOwner && emailOwner.providerUserId === identity.googleSub) {
      return emailOwner;
    }
    if (emailOwner) {
      throw emailConflict(emailOwner, 'google');
    }

    try {
      return await this.userRepository.create({
        provider: GOOGLE_PROVIDER,
        providerUserId: identity.googleSub,
        nickname: defaultNickname(identity.name, identity.email),
        email,
        profileImageUrl: identity.picture,
      });
    } catch (error) {
      const created = await this.userRepository.findByProvider(GOOGLE_PROVIDER, identity.googleSub);
      if (created) {
        return created;
      }
      // 확인한 뒤 저장하기 전에 다른 가입이 같은 이메일을 먼저 썼다 (email 도 중복 불가)
      const conflicting = await this.userRepository.findByEmail(email);
      if (conflicting) {
        throw emailConflict(conflicting, 'google');
      }
      throw error;
    }
  }

  // 사용자 줄을 잠그고, 그 사이 탈퇴하지 않았을 때만 토큰을 저장한다.
  // 비밀번호 · 구글 확인을 마친 뒤에만 부른다 (EmailAuthService 도 쓴다).
  // 비밀번호로 로그인했으면 확인에 쓴 해시를 넘긴다. 확인한 뒤 비밀번호가 바뀌었으면 옛 비밀번호이므로 거절한다.
  async issueLogin(
    user: User,
    verifiedPasswordHash: string | null = null,
  ): Promise<GoogleLoginResponse> {
    const tokens = await this.transactionRepository.run(
      async ({ userRepository, refreshTokenRepository }) => {
        const activeUser = await userRepository.lockActive(user.id);
        if (activeUser?.suspendedAt !== null && activeUser?.suspendedAt !== undefined) {
          return 'suspended';
        }
        const current = activeUser && (await userRepository.findByIdWithPassword(activeUser.id));
        if (!current) {
          return null;
        }
        if (verifiedPasswordHash !== null && current.passwordHash !== verifiedPasswordHash) {
          return 'passwordChanged';
        }
        return this.createTokens(refreshTokenRepository, current);
      },
    );
    if (tokens === 'suspended') {
      throw new HttpError(403, 'ACCOUNT_SUSPENDED', '이용이 정지된 계정입니다.');
    }
    if (tokens === 'passwordChanged') {
      throw new HttpError(401, 'LOGIN_FAILED', '이메일 또는 비밀번호가 맞지 않아요.');
    }
    if (!tokens) {
      throw userNotFound();
    }

    return {
      ...tokens,
      user: toAuthUser(user),
      hasAgreedTerms: await this.hasAgreedTerms(user.id),
    };
  }

  // 필수 약관의 현재 버전에 모두 동의했는지
  private async hasAgreedTerms(userId: number): Promise<boolean> {
    const agreed = await this.userConsentRepository.findAgreedByUserId(userId);
    return hasAgreedRequiredConsents(agreed);
  }

  // 트랜잭션 안에서 사용자 줄을 잠근 뒤에 부른다.
  private async createTokens(
    refreshTokenRepository: AuthTransactionRepositories['refreshTokenRepository'],
    { id: userId, passwordHash }: Pick<UserWithPassword, 'id' | 'passwordHash'>,
  ): Promise<AuthTokens> {
    const accessToken = await this.tokenProvider.signAccessToken(userId.toString(), passwordHash);
    const refreshToken = this.tokenProvider.issueRefreshToken();

    await refreshTokenRepository.create({
      userId,
      tokenHash: refreshToken.tokenHash,
      expiresAt: refreshToken.expiresAt,
    });

    return {
      accessToken,
      accessTokenExpiresIn: this.tokenProvider.accessTokenExpiresIn,
      refreshToken: refreshToken.token,
    };
  }
}
