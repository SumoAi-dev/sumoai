import { REQUIRED_CONSENTS } from '@sumo-ai/shared';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '#common/errors/http-error.util.ts';
import { createTestApp } from '../test/create-test-app.util.ts';

const EMAIL = 'jae@example.com';
const PASSWORD = 'password123';
const MINUTE_MS = 60_000;

type TestApp = ReturnType<typeof createTestApp>;

// 시간만 가짜로 바꾼다. 요청 · 해시 계산이 쓰는 타이머는 진짜로 둔다.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-29T12:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
});

function passTime(ms: number) {
  vi.setSystemTime(Date.now() + ms);
}

const sendCode = ({ app }: TestApp, email = EMAIL) =>
  request(app).post('/auth/signup/code').send({ email });

const verify = ({ app }: TestApp, code: string, email = EMAIL) =>
  request(app).post('/auth/signup/verify').send({ email, code });

const login = ({ app }: TestApp, password = PASSWORD, email = EMAIL) =>
  request(app).post('/auth/login').send({ email, password });

const signup = ({ app }: TestApp, signupToken: string, body: object = {}) =>
  request(app)
    .post('/auth/signup')
    .send({
      signupToken,
      name: '재영',
      password: PASSWORD,
      consents: REQUIRED_CONSENTS,
      ...body,
    });

const sentCode = ({ sentCodes }: TestApp, email = EMAIL) => sentCodes.get(email) ?? '';

const wrongCode = (testApp: TestApp) => (sentCode(testApp) === '000000' ? '111111' : '000000');

async function getSignupToken(testApp: TestApp): Promise<string> {
  await sendCode(testApp).expect(200);
  const res = await verify(testApp, sentCode(testApp)).expect(200);
  return String(res.body.signupToken);
}

async function setupMember() {
  const testApp = createTestApp();
  await signup(testApp, await getSignupToken(testApp)).expect(201);
  return testApp;
}

describe('이메일 회원가입', () => {
  it('인증번호를 확인하고 약관에 동의하면 가입하고 로그인된다', async () => {
    const testApp = createTestApp();

    const codeRes = await sendCode(testApp, ' Jae@Example.com ');
    expect(codeRes.body).toEqual({ expiresIn: 600, resendIn: 60 });
    expect(sentCode(testApp)).toMatch(/^\d{6}$/);
    const verified = await verify(testApp, sentCode(testApp));
    const res = await signup(testApp, verified.body.signupToken);

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: '1',
      email: EMAIL,
      nickname: '재영',
      photoUrl: null,
      role: 'user',
      loginProvider: 'email',
    });
    expect(res.body.hasAgreedTerms).toBe(true);
    await request(testApp.app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(200);
    expect(testApp.userConsentRepository.consentsByUserId.get(1)).toEqual(REQUIRED_CONSENTS);
  });

  it('비밀번호 원문과 인증번호 원문을 저장하지 않고, 응답에도 비밀번호를 넣지 않는다', async () => {
    const testApp = createTestApp();
    await sendCode(testApp).expect(200);
    const code = sentCode(testApp);
    expect(JSON.stringify([...testApp.emailCodeRepository.records.values()])).not.toContain(code);

    const verified = await verify(testApp, code);
    const res = await signup(testApp, verified.body.signupToken);

    const user = testApp.userRepository.users.get(1);
    expect(user?.passwordHash).toMatch(/^argon2id\$/);
    expect(user?.passwordHash).not.toContain(PASSWORD);
    expect(JSON.stringify(res.body)).not.toContain('argon2id');
  });

  it("'seed-' 로 시작하는 이메일로 가입해도 개발용 로그인 대상이 아니다", async () => {
    const testApp = createTestApp({ isDevLoginEnabled: true });
    await sendCode(testApp, 'seed-1@example.com').expect(200);
    const verified = await verify(
      testApp,
      sentCode(testApp, 'seed-1@example.com'),
      'seed-1@example.com',
    );
    await signup(testApp, verified.body.signupToken).expect(201);

    await request(testApp.app).post('/auth/dev-login').send({ userId: '1' }).expect(404);
    const users = await request(testApp.app).get('/auth/dev-users');
    expect(users.body.users).toEqual([]);
  });

  it('role 을 보내도 무시한다', async () => {
    const testApp = createTestApp();
    const create = vi.spyOn(testApp.userRepository, 'create');

    await signup(testApp, await getSignupToken(testApp), { role: 'admin' }).expect(201);

    expect(create.mock.calls[0]?.[0]).not.toHaveProperty('role');
  });

  it('이미 가입된 이메일이면 가입 방법에 맞는 409 를 주고 메일을 보내지 않는다', async () => {
    const member = await setupMember();
    member.sentCodes.clear();
    const taken = await sendCode(member, 'JAE@example.com');
    expect([taken.status, taken.body.error.code]).toEqual([409, 'EMAIL_TAKEN']);
    expect(member.sentCodes.size).toBe(0);

    const googleApp = createTestApp();
    await googleApp.createLoggedInUser();
    const google = await sendCode(googleApp, 'jaeyoung@example.com');
    expect([google.status, google.body.error.code]).toEqual([409, 'EMAIL_USED_BY_GOOGLE']);
  });

  it('인증을 마친 사이 다른 사람이 같은 이메일로 가입했으면 409', async () => {
    const testApp = createTestApp();
    await sendCode(testApp, 'jaeyoung@example.com').expect(200);
    const verified = await verify(
      testApp,
      sentCode(testApp, 'jaeyoung@example.com'),
      'jaeyoung@example.com',
    );
    await testApp.createLoggedInUser();

    const res = await signup(testApp, verified.body.signupToken);

    expect([res.status, res.body.error.code]).toEqual([409, 'EMAIL_USED_BY_GOOGLE']);
  });

  it('저장하는 순간 이메일이 겹쳐 DB 가 거절해도 500 이 아니라 409', async () => {
    const testApp = createTestApp();
    const signupToken = await getSignupToken(testApp);
    vi.spyOn(testApp.userRepository, 'create').mockImplementationOnce(async (input) => {
      await testApp.userRepository.create({ ...input, provider: 'google' });
      throw new Error('duplicate key value');
    });

    const res = await signup(testApp, signupToken);

    expect([res.status, res.body.error.code]).toEqual([409, 'EMAIL_USED_BY_GOOGLE']);
  });

  it('필수 약관이 하나라도 빠지면 400, 버전이 다르면 409', async () => {
    const testApp = createTestApp();
    const signupToken = await getSignupToken(testApp);

    const missing = await signup(testApp, signupToken, {
      consents: REQUIRED_CONSENTS.filter(({ type }) => type !== 'age'),
    });
    const outdated = await signup(testApp, signupToken, {
      consents: REQUIRED_CONSENTS.map(({ type }) => ({ type, version: '2020-01-01' })),
    });

    expect([missing.status, missing.body.error.code]).toEqual([400, 'REQUIRED_TERMS_MISSING']);
    expect([outdated.status, outdated.body.error.code]).toEqual([409, 'OUTDATED_TERMS']);
    // 거절돼도 확인표는 그대로라 다시 시도할 수 있다
    await signup(testApp, signupToken).expect(201);
  });

  it.each([
    ['짧은 비밀번호', { password: 'abc123' }, 'password'],
    ['숫자 없는 비밀번호', { password: 'abcdefgh' }, 'password'],
    ['영문 없는 비밀번호', { password: '12345678' }, 'password'],
    ['한 글자 이름', { name: '재' }, 'name'],
  ])('%s 는 400', async (_name, body, field) => {
    const testApp = createTestApp();

    const res = await signup(testApp, await getSignupToken(testApp), body);

    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe(field);
  });

  it('확인표는 한 번만 쓸 수 있고, 30분이 지나거나 지어내면 쓸 수 없다', async () => {
    const testApp = createTestApp();
    const signupToken = await getSignupToken(testApp);
    await signup(testApp, signupToken).expect(201);
    await signup(testApp, signupToken).expect(401);
    await signup(testApp, 'made-up').expect(401);

    const lateApp = createTestApp();
    const lateToken = await getSignupToken(lateApp);
    passTime(30 * MINUTE_MS);
    const res = await signup(lateApp, lateToken);
    expect([res.status, res.body.error.code]).toEqual([401, 'SIGNUP_TOKEN_INVALID']);
  });
});

describe('인증번호', () => {
  it('60초 안에는 다시 보낼 수 없고, 새 번호를 보내면 옛 번호는 못 쓴다', async () => {
    const testApp = createTestApp();
    await sendCode(testApp).expect(200);
    const first = sentCode(testApp);
    await sendCode(testApp).expect(429);
    expect(sentCode(testApp)).toBe(first);

    // 무작위 번호가 우연히 같으면 확인할 수 없으므로 다를 때까지 다시 보낸다
    do {
      passTime(MINUTE_MS);
      await sendCode(testApp).expect(200);
    } while (sentCode(testApp) === first);

    await verify(testApp, first).expect(400);
    await verify(testApp, sentCode(testApp)).expect(200);
  });

  it('틀리면 남은 횟수를 알려 주고, 5번 틀리면 맞는 번호도 못 쓴다', async () => {
    const testApp = createTestApp();
    await sendCode(testApp).expect(200);

    for (const remaining of [4, 3, 2, 1]) {
      const res = await verify(testApp, wrongCode(testApp));
      expect(res.status).toBe(400);
      expect(res.body.error.details).toEqual([
        { field: 'code', reason: `인증번호가 맞지 않아요. (남은 횟수 ${remaining}번)` },
      ]);
    }
    await verify(testApp, wrongCode(testApp)).expect(410);
    const res = await verify(testApp, sentCode(testApp));
    expect([res.status, res.body.error.code]).toEqual([410, 'EMAIL_CODE_EXPIRED']);
  });

  it('10분이 지나면 못 쓴다', async () => {
    const testApp = createTestApp();
    await sendCode(testApp).expect(200);
    passTime(10 * MINUTE_MS);

    await verify(testApp, sentCode(testApp)).expect(410);
  });

  it('한 번 맞힌 번호도 보낸 지 10분이 지나면 다시 못 쓴다', async () => {
    const testApp = createTestApp();
    await sendCode(testApp).expect(200);
    passTime(9 * MINUTE_MS);
    await verify(testApp, sentCode(testApp)).expect(200);
    passTime(MINUTE_MS);

    await verify(testApp, sentCode(testApp)).expect(410);
  });

  it('다른 이메일로 받은 번호는 쓸 수 없다', async () => {
    const testApp = createTestApp();
    await sendCode(testApp).expect(200);

    await verify(testApp, sentCode(testApp), 'other@example.com').expect(410);
  });

  it('한 이메일로 1시간에 10번까지만 보낸다', async () => {
    const testApp = createTestApp();
    for (let count = 0; count < 10; count += 1) {
      await sendCode(testApp).expect(200);
      passTime(MINUTE_MS);
    }

    await sendCode(testApp).expect(429);
  });
});

describe('이메일 로그인', () => {
  it('이메일의 대소문자 · 앞뒤 공백이 달라도 로그인된다', async () => {
    const res = await login(await setupMember(), PASSWORD, ' JAE@example.com ');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ user: { id: '1' }, hasAgreedTerms: true });
  });

  it('없는 이메일 · 틀린 비밀번호 · 구글 계정의 응답이 똑같다', async () => {
    const testApp = await setupMember();
    await testApp.createLoggedInUser();

    const wrong = await login(testApp, 'wrong-password1');
    const unknown = await login(testApp, PASSWORD, 'nobody@example.com');
    const google = await login(testApp, PASSWORD, 'jaeyoung@example.com');

    expect([wrong.status, wrong.body.error.code]).toEqual([401, 'LOGIN_FAILED']);
    expect([unknown.status, unknown.body]).toEqual([wrong.status, wrong.body]);
    expect([google.status, google.body]).toEqual([wrong.status, wrong.body]);
  });

  it('5번 틀리면 맞는 비밀번호도 10분 동안 429, 그 뒤에는 된다', async () => {
    const testApp = await setupMember();
    for (let count = 0; count < 5; count += 1) {
      await login(testApp, 'wrong-password1').expect(401);
    }

    const blocked = await login(testApp);
    expect([blocked.status, blocked.body.error.code]).toEqual([429, 'TOO_MANY_REQUESTS']);
    // 다른 이메일은 막지 않는다
    await login(testApp, PASSWORD, 'nobody@example.com').expect(401);

    passTime(10 * MINUTE_MS);
    await login(testApp).expect(200);
  });

  it('없는 이메일도 똑같이 5번 뒤에 막는다 (막히는지로 가입 여부를 알 수 없게)', async () => {
    const testApp = createTestApp();
    for (let count = 0; count < 5; count += 1) {
      await login(testApp).expect(401);
    }

    await login(testApp).expect(429);
  });

  it('이메일을 바꿔 가며 시도해도 한 곳에서 100번까지만 확인하고, 10분 뒤에 풀린다', async () => {
    const testApp = await setupMember();
    // 비밀번호 계산을 100번 하면 느리므로, 계정을 찾는 곳에서 멈춰 횟수만 센다
    const findByEmail = vi
      .spyOn(testApp.userRepository, 'findByEmail')
      .mockRejectedValue(new HttpError(401, 'LOGIN_FAILED', ''));
    for (let count = 0; count < 100; count += 1) {
      await login(testApp, PASSWORD, `user${count}@example.com`).expect(401);
    }
    findByEmail.mockRestore();

    await login(testApp).expect(429);
    passTime(10 * MINUTE_MS);
    await login(testApp).expect(200);
  });

  it('한꺼번에 여러 번 보내도 5번까지만 확인한다', async () => {
    const testApp = await setupMember();

    const results = await Promise.all(
      Array.from({ length: 8 }, () => login(testApp, 'wrong-password1')),
    );

    expect(results.filter(({ status }) => status === 401)).toHaveLength(5);
    expect(results.filter(({ status }) => status === 429)).toHaveLength(3);
  });

  it('토큰을 새로 받아도 계속 쓸 수 있고, 비밀번호가 바뀌면 그 토큰도 막힌다', async () => {
    const testApp = await setupMember();
    const { body } = await login(testApp);
    const refreshed = await request(testApp.app)
      .post('/auth/refresh')
      .send({ refreshToken: body.refreshToken })
      .expect(200);
    const getMe = () =>
      request(testApp.app)
        .get('/auth/me')
        .set('Authorization', `Bearer ${refreshed.body.accessToken}`);
    await getMe().expect(200);

    const user = testApp.userRepository.users.get(1);
    if (user) {
      user.passwordHash = 'changed';
    }
    await getMe().expect(401);
  });

  it('성공하면 틀린 횟수를 처음부터 다시 센다', async () => {
    const testApp = await setupMember();
    for (let round = 0; round < 2; round += 1) {
      for (let count = 0; count < 4; count += 1) {
        await login(testApp, 'wrong-password1').expect(401);
      }
      await login(testApp).expect(200);
    }
  });

  it('정지된 계정은 비밀번호가 맞을 때만 403', async () => {
    const testApp = await setupMember();
    const user = testApp.userRepository.users.get(1);
    if (user) {
      user.suspendedAt = new Date();
    }

    await login(testApp, 'wrong-password1').expect(401);
    const res = await login(testApp);
    expect([res.status, res.body.error.code]).toEqual([403, 'ACCOUNT_SUSPENDED']);
  });

  it('탈퇴하면 비밀번호도 지워지고, 같은 이메일로 다시 가입할 수 있다', async () => {
    const testApp = await setupMember();
    const { body } = await login(testApp);
    await request(testApp.app)
      .delete('/users/me')
      .set('Authorization', `Bearer ${body.accessToken}`)
      .expect(204);

    expect(testApp.userRepository.users.get(1)?.passwordHash).toBeNull();
    await login(testApp).expect(401);
    passTime(MINUTE_MS);
    const res = await signup(testApp, await getSignupToken(testApp));
    expect(res.body.user.id).toBe('2');
  });
});
