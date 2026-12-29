import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '#middlewares';
import type { ReportService } from '#services';
import { ReportController } from './report.controller.ts';

function appWith(reportService: Partial<ReportService>) {
  const app = express();
  app.use(express.json());
  const controller = new ReportController({
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    reportService: reportService as ReportService,
    requireAuth: (_req, res, next) => {
      res.locals.userId = '1';
      next();
    },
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
    const res = await request(appWith({}))
      .post('/reports')
      .send({ ...body, reason: undefined });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('신고를 저장하고 id 를 돌려준다', async () => {
    const create = vi.fn().mockResolvedValue({ id: '9' });
    const res = await request(appWith({ create })).post('/reports').send(body);
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: '9' });
    expect(create).toHaveBeenCalledWith('1', { ...body, roomId: 1, messageId: 13 });
  });

  it('본문이나 앞뒤 대화가 2000자를 넘으면 잘라서 받는다', async () => {
    const create = vi.fn().mockResolvedValue({ id: '9' });
    const long = '가'.repeat(2001);
    const res = await request(appWith({ create }))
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
    const res = await request(appWith({ list })).get('/admin/reports');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ reports: [] });
    expect(list).toHaveBeenCalledWith('1');
  });
});
