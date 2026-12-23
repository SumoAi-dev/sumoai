import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '#middlewares';
import type { AiService } from '#services';
import { AiController } from './ai.controller.ts';

function appWith(aiService: Partial<AiService>) {
  const app = express();
  app.use(express.json());
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  app.use('/ai', new AiController({ aiService: aiService as AiService }).router);
  app.use(errorHandler);
  return app;
}

const body = { roomTitle: '일본 여행 방', messages: [{ author: '민지', text: '오사카 가자' }] };

describe('POST /ai/summary', () => {
  it('대화가 비어 있으면 400', async () => {
    const res = await request(appWith({}))
      .post('/ai/summary')
      .send({ ...body, messages: [] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('정리본을 돌려준다', async () => {
    const summary = {
      lines: ['오사카'],
      questions: [],
      analyzedCount: 1,
      status: 'ready' as const,
    };
    const res = await request(appWith({ summarize: async () => summary }))
      .post('/ai/summary')
      .send(body);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(summary);
  });

  it('AI 가 실패하면 502', async () => {
    const res = await request(
      appWith({
        summarize: async () => {
          throw new Error('no key');
        },
      }),
    )
      .post('/ai/summary')
      .send(body);
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('AI_FAILED');
  });
});

describe('POST /ai/suggestions', () => {
  it('추천 메시지를 돌려준다', async () => {
    const suggestions = [{ chip: '교토 시장 추천 메뉴', text: '교토 시장에서 뭐 먹어야 해?' }];
    const res = await request(appWith({ suggestMessages: async () => suggestions }))
      .post('/ai/suggestions')
      .send(body);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ suggestions });
  });
});
