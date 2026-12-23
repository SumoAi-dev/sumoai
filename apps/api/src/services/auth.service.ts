import type { AuthTokens, AuthUser, GoogleLoginResponse, MeResponse } from '@sumo-ai/shared';
import { HttpError } from '#common/errors/http-error.util.ts';
import type { GoogleAuthProvider, TokenProvider } from '#providers';
import type { RefreshTokenRepository, User, UserRepository } from '#repositories';

type Deps = {
  // 테스트에서 가짜 검증기를 넣을 수 있게 필요한 메서드만 받는다.
  googleAuthProvider: Pick<GoogleAuthProvider, 'verifyIdToken'>;
  tokenProvider: TokenProvider;
  userRepository: UserRepository;
  refreshTokenRepository: RefreshTokenRepository;
};

function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email,
    nickname: user.nickname,
    photoUrl: user.photoUrl,
  };
}

// 구글 이름이 없으면 이메일 @ 앞부분을 닉네임으로 쓴다.
function defaultNickname(name: string | null, email: string): string {
  return name ?? email.split('@')[0] ?? email;
}

export class AuthService {
  private readonly googleAuthProvider: Deps['googleAuthProvider'];
  private readonly tokenProvider: TokenProvider;
  private readonly userRepository: UserRepository;
  private readonly refreshTokenRepository: RefreshTokenRepository;

  constructor({ googleAuthProvider, tokenProvider, userRepository, refreshTokenRepository }: Deps) {
    this.googleAuthProvider = googleAuthProvider;
    this.tokenProvider = tokenProvider;
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
  }

  // 구글 ID 토큰 확인 → 사용자 찾기(없으면 가입) → 토큰 발급
  async loginWithGoogle(idToken: string): Promise<GoogleLoginResponse> {
    const identity = await this.googleAuthProvider.verifyIdToken(idToken);

    const user =
      (await this.userRepository.findByGoogleSub(identity.googleSub)) ??
      (await this.userRepository.create({
        googleSub: identity.googleSub,
        email: identity.email,
        nickname: defaultNickname(identity.name, identity.email),
        photoUrl: identity.picture,
      }));

    const tokens = await this.issueTokens(user.id);
    return { ...tokens, user: toAuthUser(user), hasAgreedTerms: user.hasAgreedTerms };
  }

  // 리프레시 토큰으로 새 토큰을 받는다. 쓴 리프레시 토큰은 지우고 새것을 준다(회전).
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const tokenHash = this.tokenProvider.hashRefreshToken(refreshToken);
    const record = await this.refreshTokenRepository.findByTokenHash(tokenHash);

    if (!record) {
      throw new HttpError(401, 'INVALID_REFRESH_TOKEN', '다시 로그인해 주세요.');
    }

    await this.refreshTokenRepository.deleteByTokenHash(tokenHash);

    if (record.expiresAt.getTime() <= Date.now()) {
      throw new HttpError(401, 'INVALID_REFRESH_TOKEN', '다시 로그인해 주세요.');
    }

    return this.issueTokens(record.userId);
  }

  // 이 기기의 리프레시 토큰을 지운다. 액세스 토큰은 만료될 때까지 남지만 짧게 살아서 괜찮다.
  async logout(refreshToken: string): Promise<void> {
    const tokenHash = this.tokenProvider.hashRefreshToken(refreshToken);
    await this.refreshTokenRepository.deleteByTokenHash(tokenHash);
  }

  async getMe(userId: string): Promise<MeResponse> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new HttpError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
    }
    return { user: toAuthUser(user), hasAgreedTerms: user.hasAgreedTerms };
  }

  private async issueTokens(userId: string): Promise<AuthTokens> {
    const accessToken = await this.tokenProvider.signAccessToken(userId);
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
