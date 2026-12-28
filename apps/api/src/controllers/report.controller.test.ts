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

const body = {
  targetType: 'message',
  reason: 'spam',
  roomTitle: '일본 여행 방',
  clientTargetId: 'm1',
  author: '민지',
  content: '광고입니다',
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
    expect(create).toHaveBeenCalledWith('1', body);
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
