import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../test/create-test-app.util.ts';

// 라우트 연결 · 요청 검사 · 확인 미들웨어 · 에러 응답 모양을 본다.
describe('/auth', () => {
  it('POST /auth/google 에 idToken 이 없으면 400', async () => {
    const res = await request(createTestApp().app).post('/auth/google').send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'VALIDATION_FAILED',
        message: expect.any(String),
        details: [{ field: 'idToken', reason: expect.any(String) }],
      },
    });
  });

  it('GET /auth/me 에 토큰이 없으면 401', async () => {
    const res = await request(createTestApp().app).get('/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  it('망가진 JSON 을 보내면 500 이 아니라 400 VALIDATION_FAILED', async () => {
    const res = await request(createTestApp().app)
      .post('/auth/google')
      .set('Content-Type', 'application/json')
      .send('{');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('Authorization 의 bearer 는 대소문자를 가리지 않는다', async () => {
    const { app, createLoggedInUser } = createTestApp();
    const { accessToken } = await createLoggedInUser();

    const res = await request(app).get('/auth/me').set('Authorization', `bearer ${accessToken}`);

    expect(res.status).toBe(200);
  });

  it('GET /auth/me 에 위조한 토큰을 보내면 401', async () => {
    const res = await request(createTestApp().app)
      .get('/auth/me')
      .set('Authorization', 'Bearer forged.token.value');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('AUTH_REQUIRED');
  });

  it('GET /auth/me 는 올바른 토큰이면 사용자 정보를 돌려준다 (id 는 문자열)', async () => {
    const { app, createLoggedInUser } = createTestApp();
    const { accessToken } = await createLoggedInUser();

    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: {
        id: '1',
        email: 'jaeyoung@example.com',
        nickname: '재영',
        photoUrl: null,
        role: 'user',
        loginProvider: 'google',
      },
      hasAgreedTerms: false,
    });
  });

  it('POST /auth/logout 은 없는 토큰이어도 204', async () => {
    const res = await request(createTestApp().app)
      .post('/auth/logout')
      .send({ refreshToken: 'unknown' });

    expect(res.status).toBe(204);
  });
});
