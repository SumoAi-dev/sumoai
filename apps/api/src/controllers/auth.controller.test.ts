import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import { createContainer } from '#common/di/container.ts';

// 라우트 연결 · 요청 검사 · 확인 미들웨어 · 에러 응답 모양을 본다.
// 진짜 구글 검증은 인터넷(구글 공개키)이 필요해서 여기서 부르지 않는다. 로그인 흐름은 auth.service.test.ts 에서 가짜 검증기로 본다.
describe('/auth', () => {
  it('POST /auth/google 에 idToken 이 없으면 400', async () => {
    const res = await request(createApp(createContainer())).post('/auth/google').send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { code: 'VALIDATION_ERROR', message: expect.any(String) },
    });
  });

  it('GET /auth/me 에 토큰이 없으면 401', async () => {
    const res = await request(createApp(createContainer())).get('/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /auth/me 에 위조한 토큰을 보내면 401', async () => {
    const res = await request(createApp(createContainer()))
      .get('/auth/me')
      .set('Authorization', 'Bearer forged.token.value');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /auth/me 는 올바른 토큰이면 사용자 정보를 돌려준다', async () => {
    const cradle = createContainer();
    const user = await cradle.userRepository.create({
      googleSub: 'google-sub-1',
      email: 'jaeyoung@example.com',
      nickname: '재영',
      photoUrl: null,
    });
    const accessToken = await cradle.tokenProvider.signAccessToken(user.id);

    const res = await request(createApp(cradle))
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: { id: user.id, email: 'jaeyoung@example.com', nickname: '재영', photoUrl: null },
      hasAgreedTerms: false,
    });
  });

  it('POST /auth/logout 은 없는 토큰이어도 204', async () => {
    const res = await request(createApp(createContainer()))
      .post('/auth/logout')
      .send({ refreshToken: 'unknown' });

    expect(res.status).toBe(204);
  });
});
