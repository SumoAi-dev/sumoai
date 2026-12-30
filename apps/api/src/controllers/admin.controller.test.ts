import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword } from '#common/utils/password.util.ts';
import { AdminAccountService } from '#services';
import { createTestApp } from '../test/create-test-app.util.ts';
import {
  MemoryRefreshTokenRepository,
  MemoryTransactionRepository,
} from '../test/memory-auth-repositories.util.ts';

const EMAIL = 'admin@example.com';
const PASSWORD = 'password123';
const MINUTE_MS = 60_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-30T12:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function setupAdmin() {
  const info = vi.spyOn(console, 'info').mockImplementation(() => {});
  const testApp = createTestApp();
  const { app, userRepository, userConsentRepository } = testApp;
  await new AdminAccountService({
    userRepository,
    transactionRepository: new MemoryTransactionRepository({
      userRepository,
      userConsentRepository,
      refreshTokenRepository: new MemoryRefreshTokenRepository(),
    }),
  }).prepare({
    email: EMAIL,
    password: PASSWORD,
    name: '관리자',
    confirmExisting: async () => true,
  });
  const admin = await userRepository.findByEmail(EMAIL);
  if (!admin) {
    throw new Error('관리자를 만들지 못했습니다.');
  }
  const login = (password = PASSWORD) =>
    request(app).post('/auth/login').send({ email: EMAIL, password });
  const ping = (accessToken: string) =>
    request(app).get('/admin/ping').set('Authorization', `Bearer ${accessToken}`);
  return { ...testApp, admin, login, ping, info };
}

describe('관리자 로그인', () => {
  it('로그인 응답과 /auth/me 에 role 이 있고, 약관 화면 없이 관리자 API 를 쓸 수 있다', async () => {
    const { app, login, ping } = await setupAdmin();

    const res = await login().expect(200);
    expect(res.body).toMatchObject({ user: { role: 'admin' }, hasAgreedTerms: true });
    const me = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(me.body.user.role).toBe('admin');
    const pong = await ping(res.body.accessToken);
    expect([pong.status, pong.body]).toEqual([200, { ok: true }]);
  });

  it('로그인하지 않았으면 401, 일반 계정이면 403', async () => {
    const { app, createLoggedInUser, ping } = await setupAdmin();
    const { accessToken } = await createLoggedInUser();

    await request(app).get('/admin/ping').expect(401);
    const res = await ping(accessToken);
    expect([res.status, res.body.error.code]).toEqual([403, 'FORBIDDEN']);
  });

  it('관리자에서 빼거나 탈퇴 처리되면 이미 받은 토큰도 바로 403', async () => {
    const { admin, login, ping } = await setupAdmin();
    const { body } = await login();

    admin.role = 'user';
    await ping(body.accessToken).expect(403);
    admin.role = 'admin';
    await ping(body.accessToken).expect(200);
    admin.deletedAt = new Date();
    await ping(body.accessToken).expect(403);
  });

  it('5번 틀리면 10분이 아니라 30분 동안 막고, 한꺼번에 보내도 5번까지만 확인한다', async () => {
    const { login, info } = await setupAdmin();
    const results = await Promise.all(Array.from({ length: 8 }, () => login('wrong-password1')));
    expect(results.filter(({ status }) => status === 401)).toHaveLength(5);

    // 일반 잠금(10분)이 풀린 뒤에는 맞는 비밀번호도 틀렸을 때와 똑같이 답한다
    vi.setSystemTime(Date.now() + 29 * MINUTE_MS);
    const locked = await login();
    expect([locked.status, locked.body.error.code]).toEqual([401, 'LOGIN_FAILED']);
    expect(info).toHaveBeenLastCalledWith(expect.stringContaining('잠김'));
    vi.setSystemTime(Date.now() + MINUTE_MS);
    await login().expect(200);
  });

  it('여러 번 틀려도 응답으로 관리자 이메일인지 알 수 없다', async () => {
    const { app } = await setupAdmin();
    const tryLogin = async (email: string) => {
      const res = await request(app).post('/auth/login').send({ email, password: 'wrong-pass1' });
      return [res.status, res.body];
    };

    // 6번째는 막히고(429), 11분 뒤에는 다시 비밀번호가 틀렸다고 답한다(401)
    for (const minutes of [0, 0, 0, 0, 0, 0, 11, 0, 0, 0, 0, 0]) {
      vi.setSystemTime(Date.now() + minutes * MINUTE_MS);
      expect(await tryLogin(EMAIL)).toEqual(await tryLogin('nobody@example.com'));
    }
  });

  it('비밀번호를 바꾸면 전에 받은 토큰은 바로 막히고, 새로 로그인하면 된다', async () => {
    const { admin, login, ping, userRepository } = await setupAdmin();
    const { body: before } = await login();
    await ping(before.accessToken).expect(200);

    // 같은 비밀번호로 다시 정해도 저장되는 해시는 달라진다
    await userRepository.makeAdmin(admin.id, await hashPassword(PASSWORD));

    const denied = await ping(before.accessToken);
    expect([denied.status, denied.body.error.code]).toEqual([401, 'AUTH_REQUIRED']);
    const { body: after } = await login();
    await ping(after.accessToken).expect(200);
  });

  it('비밀번호를 확인하는 사이 비밀번호가 바뀌면 옛 비밀번호로 로그인되지 않는다', async () => {
    const { admin, login, userRepository } = await setupAdmin();
    vi.spyOn(userRepository, 'findByEmail').mockImplementationOnce(async () => {
      const before = { ...admin };
      admin.passwordHash = 'changed';
      return before;
    });

    const res = await login();

    expect([res.status, res.body.error.code]).toEqual([401, 'LOGIN_FAILED']);
  });

  it('성공과 실패를 가린 이메일로 남기고, 비밀번호는 남기지 않는다', async () => {
    const { login, info } = await setupAdmin();
    await login('wrong-password1');
    await login();

    const logs = info.mock.calls.map(([line]) => String(line));
    expect(logs).toEqual([
      expect.stringMatching(/^\[admin-login\] 2026-12-30T\S+ 실패 a\*\*\*@example\.com \S+$/),
      expect.stringMatching(/^\[admin-login\] 2026-12-30T\S+ 성공 a\*\*\*@example\.com \S+$/),
    ]);
  });

  it('관리자는 탈퇴할 수 없다', async () => {
    const { app, admin, login } = await setupAdmin();
    const { body } = await login();
    const res = await request(app)
      .delete('/users/me')
      .set('Authorization', `Bearer ${body.accessToken}`);

    expect([res.status, res.body.error.code]).toEqual([403, 'FORBIDDEN']);
    expect(admin).toMatchObject({ email: EMAIL, deletedAt: null });
  });
});
