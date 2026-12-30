import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createRequireAdmin, errorHandler } from '#middlewares';
import type { ReportService } from '#services';
import { MemoryUserRepository } from '../test/memory-auth-repositories.util.ts';
import { ReportController } from './report.controller.ts';

// 사용자 1로 로그인한 앱. isAdmin 이면 DB 의 role 이 admin 이다.
async function appWith(reportService: Partial<ReportService>, { isAdmin = false } = {}) {
  const userRepository = new MemoryUserRepository();
  const user = await userRepository.create({
    provider: 'google',
    providerUserId: 'sub-1',
    nickname: '재영',
    email: 'user1@example.com',
    profileImageUrl: null,
  });
  user.role = isAdmin ? 'admin' : 'user';
  const app = express();
  app.use(express.json());
  const controller = new ReportController({
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    reportService: reportService as ReportService,
    requireAuth: (_req, res, next) => {
      res.locals.userId = '1';
      next();
    },
    requireAdmin: createRequireAdmin({ userRepository }),
  });
  app.use('/reports', controller.router);
  app.use('/admin/reports', controller.adminRouter);
  app.use(errorHandler);
  return app;
}

const body = { targetType: 'message', reason: 'spam', roomId: '1', messageId: '13' };

const aiBody = {
  targetType: 'ai_message',
  reason: 'spam',
  roomId: '1',
  clientTargetId: 'ai-1',
  content: '이상한 답',
  before: [],
  after: [],
};

describe('POST /reports', () => {
  it('사유가 없으면 400', async () => {
    const res = await request(await appWith({}))
      .post('/reports')
      .send({ ...body, reason: undefined });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('신고를 저장하고 id 를 돌려준다', async () => {
    const create = vi.fn().mockResolvedValue({ id: '9' });
    const res = await request(await appWith({ create }))
      .post('/reports')
      .send(body);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: '9' });
    expect(create).toHaveBeenCalledWith('1', { ...body, roomId: 1, messageId: 13 });
  });

  it('본문이나 앞뒤 대화가 2000자를 넘으면 잘라서 받는다', async () => {
    const create = vi.fn().mockResolvedValue({ id: '9' });
    const long = '가'.repeat(2001);
    const res = await request(await appWith({ create }))
      .post('/reports')
      .send({ ...aiBody, content: long, before: [{ author: 'AI', content: long }] });
    expect(res.status).toBe(201);
    const clipped = '가'.repeat(2000);
    expect(create).toHaveBeenCalledWith('1', {
      ...aiBody,
      roomId: 1,
      content: clipped,
      before: [{ author: 'AI', content: clipped }],
    });
  });
});

describe('GET /admin/reports', () => {
  it('목록을 돌려준다', async () => {
    const list = vi.fn().mockResolvedValue([]);
    const res = await request(await appWith({ list }, { isAdmin: true })).get('/admin/reports');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reports: [] });
  });
});

describe('관리자 권한', () => {
  const ROUTES = [
    { method: 'get', path: '/admin/reports', name: 'list', result: [] },
    { method: 'get', path: '/admin/reports/3', name: 'get', result: {} },
    { method: 'post', path: '/admin/reports/3/review', name: 'review', result: {} },
    { method: 'post', path: '/admin/reports/3/suspend', name: 'suspend', result: {} },
    { method: 'post', path: '/admin/reports/3/withdraw', name: 'withdrawReported', result: {} },
  ] as const;

  it.each(ROUTES)(
    '$method $path 는 관리자만 쓸 수 있고, 아니면 403 이고 처리하지 않는다',
    async ({ method, path, name, result }) => {
      const run = vi.fn().mockResolvedValue(result);

      const denied = await request(await appWith({ [name]: run }))[method](path);
      expect([denied.status, denied.body.error.code]).toEqual([403, 'FORBIDDEN']);
      expect(run).not.toHaveBeenCalled();

      const allowed = await request(await appWith({ [name]: run }, { isAdmin: true }))[method](
        path,
      );
      expect(allowed.status).toBe(200);
      expect(run).toHaveBeenCalledTimes(1);
    },
  );
});
