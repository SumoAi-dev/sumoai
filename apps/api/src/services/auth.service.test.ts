import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REQUIRED_CONSENTS } from '#common/constants/consent.constant.ts';
import { env } from '#common/config/env.ts';
import { HttpError } from '#common/errors/http-error.util.ts';
import { TokenProvider, type GoogleIdentity } from '#providers';
import {
  MemoryRefreshTokenRepository,
  MemoryTransactionRepository,
  MemoryUserConsentRepository,
  MemoryUserRepository,
} from '../test/memory-auth-repositories.util.ts';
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
      throw new HttpError(401, 'GOOGLE_TOKEN_INVALID', '가짜 검증 실패');
    }
    return identity;
  },
};

function setup() {
  const tokenProvider = new TokenProvider({ env });
  const userRepository = new MemoryUserRepository();
  const refreshTokenRepository = new MemoryRefreshTokenRepository();
  const userConsentRepository = new MemoryUserConsentRepository();
  const authService = new AuthService({
    googleAuthProvider: fakeGoogleAuthProvider,
    tokenProvider,
    userRepository,
    refreshTokenRepository,
    userConsentRepository,
    transactionRepository: new MemoryTransactionRepository({
      userRepository,
      refreshTokenRepository,
      userConsentRepository,
    }),
  });
  return {
    authService,
    tokenProvider,
    userRepository,
    refreshTokenRepository,
    userConsentRepository,
  };
}

async function expectHttpError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(HttpError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe('AuthService 로그인', () => {
  it('처음 로그인하면 가입하고, 액세스 토큰으로 사용자 id 를 확인할 수 있다', async () => {
    const { authService, tokenProvider } = setup();

    const result = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    expect(result.user).toEqual({
      id: '1',
      email: identity.email,
      nickname: '재영',
      photoUrl: null,
      role: 'user',
      loginProvider: 'google',
    });
    expect(result.hasAgreedTerms).toBe(false);
    expect(result.accessTokenExpiresIn).toBe(env.accessTokenTtlSeconds);
    await expect(tokenProvider.readAccessToken(result.accessToken)).resolves.toMatchObject({
      userId: '1',
    });
  });

  it('가입할 때 기본 닉네임을 닉네임 규칙(2~10자, 한글 · 영문 · 숫자)에 맞게 다듬는다', async () => {
    const tokenProvider = new TokenProvider({ env });
    const userRepository = new MemoryUserRepository();
    const refreshTokenRepository = new MemoryRefreshTokenRepository();
    const userConsentRepository = new MemoryUserConsentRepository();
    const loginAs = (name: string | null, email: string) =>
      new AuthService({
        googleAuthProvider: {
          async verifyIdToken() {
            return { googleSub: `sub-${email}`, email, name, picture: null };
          },
        },
        tokenProvider,
        userRepository,
        refreshTokenRepository,
        userConsentRepository,
        transactionRepository: new MemoryTransactionRepository({
          userRepository,
          refreshTokenRepository,
          userConsentRepository,
        }),
      }).loginWithGoogle(GOOD_ID_TOKEN);

    const spaced = await loginAs('Jae Young Kim (YangPa)', 'a@example.com');
    const noName = await loginAs(null, 'jaeyoung.kim@example.com');
    const nothingUsable = await loginAs('!', 'a.@example.com');

    expect(spaced.user.nickname).toBe('JaeYoungKi');
    expect(noName.user.nickname).toBe('jaeyoungki');
    expect(nothingUsable.user.nickname).toMatch(/^사용자\d{4}$/);
  });

  it('같은 구글 계정으로 다시 로그인하면 같은 사용자다', async () => {
    const { authService } = setup();

    const first = await authService.loginWithGoogle(GOOD_ID_TOKEN);
    const second = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    expect(second.user.id).toBe(first.user.id);
  });

  it('이메일 계정이 쓰는 이메일로 구글 로그인하면 새 계정을 만들지 않고 409', async () => {
    const { authService, userRepository } = setup();
    await userRepository.create({
      provider: 'email',
      providerUserId: null,
      nickname: '재영',
      email: identity.email,
      profileImageUrl: null,
      passwordHash: 'hash',
    });

    await expect(authService.loginWithGoogle(GOOD_ID_TOKEN)).rejects.toMatchObject({
      status: 409,
      code: 'EMAIL_USED_BY_PASSWORD',
    });
    expect(userRepository.users.size).toBe(1);
  });

  it('구글 토큰 검증에 실패하면 로그인하지 않는다', async () => {
    const { authService } = setup();

    await expectHttpError(authService.loginWithGoogle('bad-token'), 'GOOGLE_TOKEN_INVALID');
  });

  it('필수 약관의 현재 버전에 모두 동의했으면 hasAgreedTerms 가 true', async () => {
    const { authService, userConsentRepository } = setup();
    userConsentRepository.consentsByUserId.set(1, [...REQUIRED_CONSENTS]);

    const result = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    expect(result.hasAgreedTerms).toBe(true);
  });

  it('약관 버전이 예전 것이면 hasAgreedTerms 가 false', async () => {
    const { authService, userConsentRepository } = setup();
    userConsentRepository.consentsByUserId.set(
      1,
      REQUIRED_CONSENTS.map((consent) => ({ ...consent, version: '2000-01-01' })),
    );

    const result = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    expect(result.hasAgreedTerms).toBe(false);
  });
});

describe('AuthService 리프레시 · 로그아웃', () => {
  it('리프레시하면 새 토큰을 주고, 쓴 토큰은 폐기한다', async () => {
    const { authService, tokenProvider, refreshTokenRepository } = setup();
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    const refreshed = await authService.refresh(login.refreshToken);

    expect(refreshed.refreshToken).not.toBe(login.refreshToken);
    const used = await refreshTokenRepository.findByTokenHash(
      tokenProvider.hashRefreshToken(login.refreshToken),
    );
    expect(used?.revokedAt).toBeInstanceOf(Date);
    await expect(authService.refresh(refreshed.refreshToken)).resolves.toBeDefined();
  });

  it('없는 리프레시 토큰은 쓸 수 없다', async () => {
    const { authService } = setup();

    await expectHttpError(authService.refresh('unknown'), 'REFRESH_TOKEN_INVALID');
  });

  it('만료된 리프레시 토큰은 쓸 수 없다', async () => {
    const { authService, tokenProvider, refreshTokenRepository } = setup();
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);
    const expired = tokenProvider.issueRefreshToken(new Date(2000, 0, 1));
    await refreshTokenRepository.create({
      userId: Number(login.user.id),
      tokenHash: expired.tokenHash,
      expiresAt: expired.expiresAt,
    });

    await expectHttpError(authService.refresh(expired.token), 'REFRESH_TOKEN_INVALID');
  });

  it('로그아웃하면 그 리프레시 토큰은 쓸 수 없다', async () => {
    const { authService } = setup();
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    await authService.logout(login.refreshToken);

    await expectHttpError(authService.refresh(login.refreshToken), 'REFRESH_TOKEN_INVALID');
  });
});

describe('AuthService 동시 요청', () => {
  it('첫 로그인 가입이 동시에 겹쳐 중복 오류가 나도, 먼저 가입된 사용자로 로그인한다', async () => {
    const { authService, userRepository } = setup();
    // 다른 요청이 먼저 가입시킨 뒤 내 가입은 중복 오류로 실패하는 상황을 흉내 낸다
    const originalCreate = userRepository.create.bind(userRepository);
    userRepository.create = async (input) => {
      await originalCreate(input);
      throw new Error('duplicate key value violates unique constraint');
    };

    const result = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    expect(result.user.id).toBe('1');
    expect(userRepository.users.size).toBe(1);
  });

  it('탈퇴한 사용자의 리프레시 토큰으로는 새 토큰을 받을 수 없다', async () => {
    const { authService, userRepository } = setup();
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);
    await userRepository.anonymize(Number(login.user.id));

    await expectHttpError(authService.refresh(login.refreshToken), 'REFRESH_TOKEN_INVALID');
  });
});

// 가짜 시계를 앞으로 돌린다
function passSeconds(seconds: number) {
  vi.setSystemTime(Date.now() + seconds * 1000);
}

describe('AuthService 도난 감지', () => {
  // 폐기한 뒤 흐른 시간에 따라 결과가 달라서 시계만 가짜로 바꾼다
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('쓴 토큰이 60초 안에 다시 오면 거절만 하고, 다른 기기는 로그인을 유지한다', async () => {
    const { authService } = setup();
    const phone = await authService.loginWithGoogle(GOOD_ID_TOKEN);
    const laptop = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    // 폰이 새 토큰 응답을 못 받아 같은 토큰을 다시 보낸다
    await authService.refresh(phone.refreshToken);
    passSeconds(60);
    await expectHttpError(authService.refresh(phone.refreshToken), 'REFRESH_TOKEN_INVALID');

    await expect(authService.refresh(laptop.refreshToken)).resolves.toBeDefined();
  });

  it('폐기된 리프레시 토큰이 다시 오면, 그 사용자의 토큰을 모두 폐기한다', async () => {
    const { authService } = setup();
    // 재영의 폰에서 토큰 A 를 복사해 간 상황
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);
    const stolenToken = login.refreshToken;

    // 해커가 먼저 A 로 새 토큰 B 를 받는다
    const attacker = await authService.refresh(stolenToken);

    // 60초가 지나 재영의 앱이 A 로 리프레시 → 이미 폐기된 A 가 다시 왔으니 도난으로 본다
    passSeconds(61);
    await expectHttpError(authService.refresh(stolenToken), 'REFRESH_TOKEN_INVALID');

    // 해커의 B 도 함께 폐기되어 쓸 수 없다
    await expectHttpError(authService.refresh(attacker.refreshToken), 'REFRESH_TOKEN_INVALID');
  });

  it('도난 감지는 그 사용자의 토큰만 폐기한다', async () => {
    const { authService, refreshTokenRepository } = setup();
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);
    const otherUserToken = await refreshTokenRepository.create({
      userId: 999,
      tokenHash: 'other-user-hash',
      expiresAt: new Date(Date.now() + 60_000),
    });

    await authService.refresh(login.refreshToken);
    passSeconds(61);
    await expectHttpError(authService.refresh(login.refreshToken), 'REFRESH_TOKEN_INVALID');

    expect(otherUserToken.revokedAt).toBeNull();
  });
});

describe('AuthService getMe', () => {
  it('로그인한 사용자 정보를 돌려준다', async () => {
    const { authService } = setup();
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);

    await expect(authService.getMe(login.user.id)).resolves.toMatchObject({
      user: { id: login.user.id },
      hasAgreedTerms: false,
    });
  });

  it('숫자가 아닌 id 는 401', async () => {
    const { authService } = setup();

    await expectHttpError(authService.getMe('not-a-number'), 'AUTH_REQUIRED');
  });
});
