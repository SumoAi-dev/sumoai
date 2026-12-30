import { NICKNAME_MAX_LENGTH, NICKNAME_PROBLEM_MESSAGES } from '@sumo-ai/shared';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { REQUIRED_CONSENTS } from '#common/constants/consent.constant.ts';
import { createTestApp } from '../test/create-test-app.util.ts';

describe('/users', () => {
  it('로그인하지 않으면 모든 경로가 401', async () => {
    const { app } = createTestApp();

    const responses = await Promise.all([
      request(app)
        .post('/users/me/consents')
        .send({ consents: [...REQUIRED_CONSENTS] }),
      request(app).patch('/users/me').send({ nickname: '새닉네임' }),
      request(app).delete('/users/me'),
    ]);

    expect(responses.map((res) => res.status)).toEqual([401, 401, 401]);
  });

  it('POST /users/me/consents 로 동의하면 /auth/me 의 hasAgreedTerms 가 true', async () => {
    const { app, createLoggedInUser } = createTestApp();
    const { accessToken } = await createLoggedInUser();
    const auth = `Bearer ${accessToken}`;

    const agreed = await request(app)
      .post('/users/me/consents')
      .set('Authorization', auth)
      .send({ consents: [...REQUIRED_CONSENTS] });
    const me = await request(app).get('/auth/me').set('Authorization', auth);

    expect(agreed.status).toBe(200);
    expect(agreed.body).toEqual({ hasAgreedTerms: true });
    expect(me.body.hasAgreedTerms).toBe(true);
  });

  it('PATCH /users/me 는 앞뒤 공백을 빼고 저장한다', async () => {
    const { app, createLoggedInUser } = createTestApp();
    const { accessToken } = await createLoggedInUser();

    const res = await request(app)
      .patch('/users/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ nickname: '  새닉네임  ' });

    expect(res.status).toBe(200);
    expect(res.body.user.nickname).toBe('새닉네임');
  });

  it('PATCH /users/me 에 빈 닉네임 · 너무 긴 닉네임은 400', async () => {
    const { app, createLoggedInUser } = createTestApp();
    const { accessToken } = await createLoggedInUser();
    const auth = `Bearer ${accessToken}`;

    const blank = await request(app)
      .patch('/users/me')
      .set('Authorization', auth)
      .send({ nickname: '   ' });
    const tooLong = await request(app)
      .patch('/users/me')
      .set('Authorization', auth)
      .send({ nickname: '가'.repeat(NICKNAME_MAX_LENGTH + 1) });

    expect(blank.status).toBe(400);
    expect(tooLong.status).toBe(400);
  });

  it('PATCH /users/me 닉네임 규칙 위반은 VALIDATION_FAILED 와 칸별 이유(details)를 준다', async () => {
    const { app, createLoggedInUser } = createTestApp();
    const { accessToken } = await createLoggedInUser();
    const send = (nickname: string) =>
      request(app)
        .patch('/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ nickname });

    const [oneChar, withSpace, withSymbol] = await Promise.all([
      send('홍'),
      send('홍 길동'),
      send('길동!'),
    ]);

    expect(oneChar.body.error).toEqual({
      code: 'VALIDATION_FAILED',
      message: expect.any(String),
      details: [{ field: 'nickname', reason: NICKNAME_PROBLEM_MESSAGES.length }],
    });
    expect(withSpace.body.error.details).toEqual([
      { field: 'nickname', reason: NICKNAME_PROBLEM_MESSAGES.characters },
    ]);
    expect(withSymbol.status).toBe(400);
  });

  it('DELETE /users/me 로 탈퇴하면 204, 그 뒤 /auth/me 는 404', async () => {
    const { app, createLoggedInUser } = createTestApp();
    const { accessToken } = await createLoggedInUser();
    const auth = `Bearer ${accessToken}`;

    const withdrawn = await request(app).delete('/users/me').set('Authorization', auth);
    const me = await request(app).get('/auth/me').set('Authorization', auth);

    expect(withdrawn.status).toBe(204);
    expect(me.status).toBe(404);
  });

  it('탈퇴하면 그 사용자의 소켓을 끊는다. 탈퇴에 실패하면 끊지 않는다', async () => {
    const { app, createLoggedInUser, socketProvider } = createTestApp();
    const { user, accessToken } = await createLoggedInUser();
    const disconnectUser = vi.spyOn(socketProvider, 'disconnectUser');
    const withdraw = () =>
      request(app).delete('/users/me').set('Authorization', `Bearer ${accessToken}`);

    const first = await withdraw();
    const second = await withdraw();

    expect([first.status, second.status]).toEqual([204, 404]);
    expect(disconnectUser.mock.calls).toEqual([[user.id.toString()]]);
  });
});
