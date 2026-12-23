import type { AuthTokens, GoogleLoginResponse, MeResponse } from '@sumo-ai/shared';
import { HttpError } from '#common/errors/http-error.util.ts';
import { toAuthUser } from '#common/utils/auth-user.util.ts';
import { hasAgreedRequiredConsents } from '#common/utils/consent.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type { GoogleAuthProvider, TokenProvider } from '#providers';
import type { RefreshTokenRepository, UserConsentRepository, UserRepository } from '#repositories';

const GOOGLE_PROVIDER = 'google';

// 테스트에서 메모리 저장소 · 가짜 검증기를 넣을 수 있게 쓰는 메서드만 받는다.
type Deps = {
  googleAuthProvider: Pick<GoogleAuthProvider, 'verifyIdToken'>;
  tokenProvider: TokenProvider;
  userRepository: Pick<UserRepository, 'findById' | 'findByProvider' | 'create'>;
  refreshTokenRepository: Pick<
    RefreshTokenRepository,
    'create' | 'findByTokenHash' | 'revoke' | 'revokeAllForUser'
  >;
  userConsentRepository: Pick<UserConsentRepository, 'findAgreedByUserId'>;
};

// 구글 이름이 없으면 이메일 @ 앞부분을 닉네임으로 쓴다.
function defaultNickname(name: string | null, email: string): string {
  return name ?? email.split('@')[0] ?? email;
}

function invalidRefreshToken() {
  return new HttpError(401, 'INVALID_REFRESH_TOKEN', '다시 로그인해 주세요.');
}

export class AuthService {
  private readonly googleAuthProvider: Deps['googleAuthProvider'];
  private readonly tokenProvider: TokenProvider;
  private readonly userRepository: Deps['userRepository'];
  private readonly refreshTokenRepository: Deps['refreshTokenRepository'];
  private readonly userConsentRepository: Deps['userConsentRepository'];

  constructor({
    googleAuthProvider,
    tokenProvider,
    userRepository,
    refreshTokenRepository,
    userConsentRepository,
  }: Deps) {
    this.googleAuthProvider = googleAuthProvider;
    this.tokenProvider = tokenProvider;
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
    this.userConsentRepository = userConsentRepository;
  }

  // 구글 ID 토큰 확인 → 사용자 찾기(없으면 가입) → 토큰 발급
  async loginWithGoogle(idToken: string): Promise<GoogleLoginResponse> {
    const identity = await this.googleAuthProvider.verifyIdToken(idToken);

    const user =
      (await this.userRepository.findByProvider(GOOGLE_PROVIDER, identity.googleSub)) ??
      (await this.userRepository.create({
        provider: GOOGLE_PROVIDER,
        providerUserId: identity.googleSub,
        nickname: defaultNickname(identity.name, identity.email),
        email: identity.email,
        profileImageUrl: identity.picture,
      }));

    const tokens = await this.issueTokens(user.id);
    return {
      ...tokens,
      user: toAuthUser(user),
      hasAgreedTerms: await this.hasAgreedTerms(user.id),
    };
  }

  // 리프레시 토큰으로 새 토큰을 받는다. 쓴 토큰은 폐기하고 새것을 준다(회전).
  // 이미 폐기된 토큰이 다시 오면 누군가 복사해 간 것으로 보고, 이 사용자의 토큰을 모두 폐기한다(도난 감지).
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const tokenHash = this.tokenProvider.hashRefreshToken(refreshToken);
    const record = await this.refreshTokenRepository.findByTokenHash(tokenHash);

    if (!record) {
      throw invalidRefreshToken();
    }

    if (record.revokedAt !== null) {
      await this.revokeAllBecauseOfReuse(record.userId);
      throw invalidRefreshToken();
    }

    if (record.expiresAt.getTime() <= Date.now()) {
      await this.refreshTokenRepository.revoke(tokenHash);
      throw invalidRefreshToken();
    }

    // 같은 토큰이 동시에 두 번 오면 한쪽만 폐기에 성공한다. 진 쪽은 재사용으로 본다.
    const isRevokedNow = await this.refreshTokenRepository.revoke(tokenHash);
    if (!isRevokedNow) {
      await this.revokeAllBecauseOfReuse(record.userId);
      throw invalidRefreshToken();
    }

    return this.issueTokens(record.userId);
  }

  // 이 기기의 리프레시 토큰을 폐기한다. 액세스 토큰은 만료될 때까지 남지만 짧게 살아서 괜찮다.
  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.tokenProvider.hashRefreshToken(refreshToken);
    await this.refreshTokenRepository.revoke(tokenHash);
  }

  async getMe(userId: string): Promise<MeResponse> {
    const user = await this.userRepository.findById(parseUserId(userId));
    if (!user || user.deletedAt !== null) {
      throw new HttpError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
    }
    return { user: toAuthUser(user), hasAgreedTerms: await this.hasAgreedTerms(user.id) };
  }

  // 필수 약관의 현재 버전에 모두 동의했는지
  private async hasAgreedTerms(userId: number): Promise<boolean> {
    const agreed = await this.userConsentRepository.findAgreedByUserId(userId);
    return hasAgreedRequiredConsents(agreed);
  }

  private async revokeAllBecauseOfReuse(userId: number): Promise<void> {
    console.warn(
      `[auth] 폐기된 리프레시 토큰이 다시 쓰였다. user=${userId} 의 토큰을 모두 폐기한다.`,
    );
    await this.refreshTokenRepository.revokeAllForUser(userId);
  }

  private async issueTokens(userId: number): Promise<AuthTokens> {
    const accessToken = await this.tokenProvider.signAccessToken(userId.toString());
    const refreshToken = this.tokenProvider.issueRefreshToken();

    await this.refreshTokenRepository.create({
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
