import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../test/create-test-app.util.ts';

// 개발용 로그인: 켜졌을 때만 경로가 있고, 고른 사용자로 토큰을 내준다.
describe('/auth 개발용 로그인', () => {
  it('꺼져 있으면 GET /auth/dev-users 와 POST /auth/dev-login 은 404', async () => {
    const { app } = createTestApp();

    expect((await request(app).get('/auth/dev-users')).status).toBe(404);
    expect((await request(app).post('/auth/dev-login').send({ userId: '1' })).status).toBe(404);
  });

  it('켜져 있으면 탈퇴하지 않은 사용자 목록을 돌려준다', async () => {
    const { app, createLoggedInUser, userRepository } = createTestApp({ isDevLoginEnabled: true });
    const { user } = await createLoggedInUser();
    const withdrawn = await userRepository.create({
      provider: 'google',
      providerUserId: 'google-sub-2',
      nickname: '민지',
      email: null,
      profileImageUrl: null,
    });
    await userRepository.anonymize(withdrawn.id);

    const res = await request(app).get('/auth/dev-users');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      users: [{ id: String(user.id), nickname: '재영', providerUserId: 'google-sub-1' }],
    });
  });

  it('켜져 있으면 고른 사용자로 로그인해 토큰을 받는다', async () => {
    const { app, createLoggedInUser } = createTestApp({ isDevLoginEnabled: true });
    const { user } = await createLoggedInUser();

    const res = await request(app)
      .post('/auth/dev-login')
      .send({ userId: String(user.id) });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
      user: { id: String(user.id), nickname: '재영' },
      hasAgreedTerms: false,
    });

    // 받은 액세스 토큰으로 내 정보를 볼 수 있다
    const me = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${res.body.accessToken}`);
    expect(me.status).toBe(200);
  });

  it('없는 사용자면 404 USER_NOT_FOUND', async () => {
    const { app } = createTestApp({ isDevLoginEnabled: true });

    const res = await request(app).post('/auth/dev-login').send({ userId: '999' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });

  it('userId 가 숫자 문자열이 아니면 400 VALIDATION_FAILED', async () => {
    const { app } = createTestApp({ isDevLoginEnabled: true });

    const res = await request(app).post('/auth/dev-login').send({ userId: 'abc' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});
