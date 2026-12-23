import { describe, expect, it } from 'vitest';
import { env } from '#common/config/env.ts';
import { HttpError } from '#common/errors/http-error.util.ts';
import { TokenProvider, type GoogleIdentity } from '#providers';
import { RefreshTokenRepository, UserRepository } from '#repositories';
import { AuthService } from './auth.service.ts';

const GOOD_ID_TOKEN = 'good-google-id-token';

const identity: GoogleIdentity = {
  googleSub: 'google-sub-1',
  email: 'jaeyoung@example.com',
  name: '재영',
  picture: null,
};

// 진짜 구글 대신 쓰는 가짜 검증기. GOOD_ID_TOKEN 만 통과시킨다.
const fakeGoogleAuthProvider = {
  async verifyIdToken(idToken: string) {
    if (idToken !== GOOD_ID_TOKEN) {
      throw new HttpError(401, 'INVALID_GOOGLE_TOKEN', '가짜 검증 실패');
    }
    return identity;
  },
};

function setup() {
  const tokenProvider = new TokenProvider({ env });
  const refreshTokenRepository = new RefreshTokenRepository();
  const authService = new AuthService({
    googleAuthProvider: fakeGoogleAuthProvider,
    tokenProvider,
    userRepository: new UserRepository(),
    refreshTokenRepository,
  });
  return { authService, tokenProvider, refreshTokenRepository };
}

async function expectHttpError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(HttpError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe('AuthService', () => {
  it('처음 로그인하면 가입하고, 액세스 토큰으로 사용자 id 를 확인할 수 있다', async () => {
    const { authService, tokenProvider } = setup();

    const result = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    expect(result.user).toMatchObject({ email: identity.email, nickname: '재영' });
    expect(result.hasAgreedTerms).toBe(false);
    expect(result.accessTokenExpiresIn).toBe(env.accessTokenTtlSeconds);
    await expect(tokenProvider.verifyAccessToken(result.accessToken)).resolves.toBe(result.user.id);
  });

  it('같은 구글 계정으로 다시 로그인하면 같은 사용자다', async () => {
    const { authService } = setup();

    const first = await authService.loginWithGoogle(GOOD_ID_TOKEN);
    const second = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    expect(second.user.id).toBe(first.user.id);
  });

  it('구글 토큰 검증에 실패하면 로그인하지 않는다', async () => {
    const { authService } = setup();

    await expectHttpError(authService.loginWithGoogle('bad-token'), 'INVALID_GOOGLE_TOKEN');
  });

  it('리프레시 토큰으로 새 토큰을 받으면, 쓴 리프레시 토큰은 다시 쓸 수 없다', async () => {
    const { authService } = setup();
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    const refreshed = await authService.refresh(login.refreshToken);

    expect(refreshed.refreshToken).not.toBe(login.refreshToken);
    await expectHttpError(authService.refresh(login.refreshToken), 'INVALID_REFRESH_TOKEN');
    await expect(authService.refresh(refreshed.refreshToken)).resolves.toBeDefined();
  });

  it('만료된 리프레시 토큰은 쓸 수 없다', async () => {
    const { authService, tokenProvider, refreshTokenRepository } = setup();
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);
    const expired = tokenProvider.issueRefreshToken(new Date(2000, 0, 1));
    await refreshTokenRepository.create({
      userId: login.user.id,
      tokenHash: expired.tokenHash,
      expiresAt: expired.expiresAt,
    });

    await expectHttpError(authService.refresh(expired.token), 'INVALID_REFRESH_TOKEN');
  });

  it('로그아웃하면 리프레시 토큰을 쓸 수 없다', async () => {
    const { authService } = setup();
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    await authService.logout(login.refreshToken);

    await expectHttpError(authService.refresh(login.refreshToken), 'INVALID_REFRESH_TOKEN');
  });

  it('getMe 는 로그인한 사용자 정보를 돌려준다', async () => {
    const { authService } = setup();
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    await expect(authService.getMe(login.user.id)).resolves.toMatchObject({
      user: { id: login.user.id },
      hasAgreedTerms: false,
    });
  });
});
