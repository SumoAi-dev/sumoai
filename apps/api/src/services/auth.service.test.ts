import { afterEach, describe, expect, it, vi } from 'vitest';
import { REQUIRED_CONSENTS } from '#common/constants/consent.constant.ts';
import { env } from '#common/config/env.ts';
import { createAdminAccount, parseAdminAccounts } from '#common/utils/admin-account.util.ts';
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

const ADMIN_EMAIL = 'admin@example.com';
const ADMIN_PASSWORD = 'admin-password';
const adminAccounts = parseAdminAccounts(await createAdminAccount(ADMIN_EMAIL, ADMIN_PASSWORD));

function setup() {
  const tokenProvider = new TokenProvider({ env });
  const userRepository = new MemoryUserRepository();
  const refreshTokenRepository = new MemoryRefreshTokenRepository();
  const userConsentRepository = new MemoryUserConsentRepository();
  const authService = new AuthService({
    env: { adminAccounts },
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
    });
    expect(result.hasAgreedTerms).toBe(false);
    expect(result.accessTokenExpiresIn).toBe(env.accessTokenTtlSeconds);
    await expect(tokenProvider.verifyAccessToken(result.accessToken)).resolves.toBe('1');
  });

  it('가입할 때 기본 닉네임을 닉네임 규칙(2~10자, 한글 · 영문 · 숫자)에 맞게 다듬는다', async () => {
    const tokenProvider = new TokenProvider({ env });
    const userRepository = new MemoryUserRepository();
    const refreshTokenRepository = new MemoryRefreshTokenRepository();
    const userConsentRepository = new MemoryUserConsentRepository();
    const loginAs = (name: string | null, email: string) =>
      new AuthService({
        env: { adminAccounts },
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

describe('AuthService 도난 감지', () => {
  it('폐기된 리프레시 토큰이 다시 오면, 그 사용자의 토큰을 모두 폐기한다', async () => {
    const { authService } = setup();
    // 재영의 폰에서 토큰 A 를 복사해 간 상황
    const login = await authService.loginWithGoogle(GOOD_ID_TOKEN);
    const stolenToken = login.refreshToken;

    // 해커가 먼저 A 로 새 토큰 B 를 받는다
    const attacker = await authService.refresh(stolenToken);

    // 재영의 앱이 A 로 리프레시 → 이미 폐기된 A 가 다시 왔으니 도난으로 본다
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

describe('AuthService 이메일 로그인', () => {
  afterEach(() => vi.useRealTimers());

  it('관리자는 가입 없이 로그인하고, 다시 로그인해도 같은 사용자다', async () => {
    const { authService, userRepository } = setup();
    const first = await authService.loginWithEmail(ADMIN_EMAIL, ADMIN_PASSWORD);
    const second = await authService.loginWithEmail(ADMIN_EMAIL, ADMIN_PASSWORD);

    expect(first.user).toMatchObject({ email: ADMIN_EMAIL, nickname: '관리자' });
    expect(second.user.id).toBe(first.user.id);
    expect(userRepository.users.size).toBe(1);
  });

  it('틀린 비밀번호와 없는 이메일은 같은 오류이고 사용자를 만들지 않는다', async () => {
    const { authService, userRepository } = setup();
    await expectHttpError(authService.loginWithEmail(ADMIN_EMAIL, 'x'), 'LOGIN_FAILED');
    await expectHttpError(
      authService.loginWithEmail('nobody@example.com', ADMIN_PASSWORD),
      'LOGIN_FAILED',
    );
    expect(userRepository.users.size).toBe(0);
  });

  it('한꺼번에 보내도 5번 틀리면 맞는 비밀번호까지 1분 동안 막는다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { authService } = setup();
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () => authService.loginWithEmail(ADMIN_EMAIL, 'x')),
    );
    const codes = results.map((result) => result.status === 'rejected' && result.reason.code);
    expect(codes.filter((code) => code === 'LOGIN_FAILED')).toHaveLength(5);
    expect(codes.filter((code) => code === 'TOO_MANY_ATTEMPTS')).toHaveLength(3);
    await expectHttpError(
      authService.loginWithEmail(ADMIN_EMAIL, ADMIN_PASSWORD),
      'TOO_MANY_ATTEMPTS',
    );

    vi.setSystemTime(Date.now() + 60_001);
    const login = await authService.loginWithEmail(ADMIN_EMAIL, ADMIN_PASSWORD);
    expect(login.user.email).toBe(ADMIN_EMAIL);
  });
});

describe('AuthService 회원가입', () => {
  const SIGNUP = { email: 'new@example.com', password: 'password-1', nickname: '새사람' };

  it('가입하면 바로 로그인되고, 같은 비밀번호로만 다시 로그인된다', async () => {
    const { authService, userRepository } = setup();
    const signedUp = await authService.signup(SIGNUP);
    expect(signedUp).toMatchObject({ user: { nickname: '새사람' }, hasAgreedTerms: false });
    expect(JSON.stringify([...userRepository.users.values()])).not.toContain(SIGNUP.password);

    const login = await authService.loginWithEmail(SIGNUP.email, SIGNUP.password);
    expect(login.user.id).toBe(signedUp.user.id);
    await expectHttpError(authService.loginWithEmail(SIGNUP.email, 'password-2'), 'LOGIN_FAILED');
  });

  it('이미 가입한 이메일과 관리자 이메일로는 가입할 수 없다', async () => {
    const { authService } = setup();
    await authService.signup(SIGNUP);
    await expectHttpError(authService.signup(SIGNUP), 'EMAIL_ALREADY_USED');
    await expectHttpError(
      authService.signup({ ...SIGNUP, email: ADMIN_EMAIL }),
      'EMAIL_ALREADY_USED',
    );
  });

  it('한 사람이 막혀도 다른 이메일은 로그인된다', async () => {
    const { authService } = setup();
    await authService.signup(SIGNUP);
    await Promise.allSettled(
      Array.from({ length: 6 }, () => authService.loginWithEmail(ADMIN_EMAIL, 'x')),
    );
    await expectHttpError(
      authService.loginWithEmail(ADMIN_EMAIL, ADMIN_PASSWORD),
      'TOO_MANY_ATTEMPTS',
    );
    const login = await authService.loginWithEmail(SIGNUP.email, SIGNUP.password);
    expect(login.user.nickname).toBe('새사람');
  });
});
