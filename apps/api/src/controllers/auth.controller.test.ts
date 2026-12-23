import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import { env } from '#common/config/env.ts';
import { createRequireAuth } from '#middlewares';
import { GoogleAuthProvider, TokenProvider } from '#providers';
import { AuthService } from '#services';
import {
  MemoryRefreshTokenRepository,
  MemoryUserConsentRepository,
  MemoryUserRepository,
} from '../test/memory-auth-repositories.util.ts';
import { AuthController } from './auth.controller.ts';
import { Controller } from './controller.ts';
import { HealthController } from './health.controller.ts';

// 라우트 연결 · 요청 검사 · 확인 미들웨어 · 에러 응답 모양을 본다.
// CI 에는 DB 가 없어서 저장소는 메모리로 바꿔 끼운다.
// 진짜 구글 검증은 인터넷(구글 공개키)이 필요해서 부르지 않는다. 로그인 흐름은 auth.service.test.ts 에서 본다.
function setup() {
  const tokenProvider = new TokenProvider({ env });
  const userRepository = new MemoryUserRepository();
  const authService = new AuthService({
    googleAuthProvider: new GoogleAuthProvider({ env }),
    tokenProvider,
    userRepository,
    refreshTokenRepository: new MemoryRefreshTokenRepository(),
    userConsentRepository: new MemoryUserConsentRepository(),
  });
  const controller = new Controller({
    healthController: new HealthController(),
    authController: new AuthController({
      authService,
      requireAuth: createRequireAuth({ tokenProvider }),
    }),
  });
  return { app: createApp({ env, controller }), tokenProvider, userRepository };
}

describe('/auth', () => {
  it('POST /auth/google 에 idToken 이 없으면 400', async () => {
    const res = await request(setup().app).post('/auth/google').send({});

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { code: 'VALIDATION_ERROR', message: expect.any(String) },
    });
  });

  it('GET /auth/me 에 토큰이 없으면 401', async () => {
    const res = await request(setup().app).get('/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /auth/me 에 위조한 토큰을 보내면 401', async () => {
    const res = await request(setup().app)
      .get('/auth/me')
      .set('Authorization', 'Bearer forged.token.value');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /auth/me 는 올바른 토큰이면 사용자 정보를 돌려준다 (id 는 문자열)', async () => {
    const { app, tokenProvider, userRepository } = setup();
    const user = await userRepository.create({
      provider: 'google',
      providerUserId: 'google-sub-1',
      nickname: '재영',
      email: 'jaeyoung@example.com',
      profileImageUrl: null,
    });
    const accessToken = await tokenProvider.signAccessToken(user.id.toString());

    const res = await request(app).get('/auth/me').set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: { id: '1', email: 'jaeyoung@example.com', nickname: '재영', photoUrl: null },
      hasAgreedTerms: false,
    });
  });

  it('POST /auth/logout 은 없는 토큰이어도 204', async () => {
    const res = await request(setup().app).post('/auth/logout').send({ refreshToken: 'unknown' });

    expect(res.status).toBe(204);
  });
});
