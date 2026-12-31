import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandler } from '#middlewares';
import { createTestApp } from '../test/create-test-app.util.ts';
import type { AiService, RoomService, VoteService } from '#services';
import { roomNotFound } from '../services/room.service.ts';
import { AiController } from './ai.controller.ts';

function appWith(
  aiService: Partial<AiService>,
  assertMember: RoomService['assertMember'] = async () => {},
  listClosedResults: VoteService['listClosedResults'] = async () => [],
) {
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use(
    '/ai',
    // 로그인 검사는 아래 '로그인' 테스트에서 진짜 미들웨어로 본다.
    new AiController({
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      aiService: aiService as AiService,
      roomService: { assertMember },
      voteService: { listClosedResults },
      requireAuth: (_req, res, next) => {
        res.locals.userId = 'user-1';
        next();
      },
    }).router,
  );
  app.use(errorHandler);
  return app;
}

const body = {
  roomTitle: '일본 여행 방',
  messages: [{ id: '1', author: '민지', text: '오사카 가자' }],
};

describe('POST /ai/summary', () => {
  it('대화가 비어 있으면 400', async () => {
    const res = await request(appWith({}))
      .post('/ai/summary')
      .send({ ...body, messages: [] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('메시지 id 가 없으면 새 메시지를 셀 수 없어 400', async () => {
    const res = await request(appWith({}))
      .post('/ai/summary')
      .send({ ...body, messages: [{ author: '민지', text: '오사카 가자' }] });
    expect(res.status).toBe(400);
  });

  it('정리본을 돌려준다', async () => {
    const summary = {
      lines: ['오사카'],
      questions: [],
      analyzedCount: 1,
      status: 'ready' as const,
    };
    const summarize = vi.fn(async () => summary);
    const res = await request(appWith({ summarize })).post('/ai/summary').send(body);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(summary);
    // 사용자는 본문이 아니라 로그인 정보에서 꺼내 넘긴다.
    expect(summarize).toHaveBeenCalledWith('user-1', expect.objectContaining(body), []);
  });

  it('본문에 userId 를 넣어도 로그인한 사용자로 요약한다', async () => {
    const summarize = vi.fn(async () => ({
      lines: [],
      questions: [],
      analyzedCount: 1,
      status: 'ready' as const,
    }));
    await request(appWith({ summarize }))
      .post('/ai/summary')
      .send({ ...body, userId: 'someone-else' });
    expect(summarize).toHaveBeenCalledWith(
      'user-1',
      expect.not.objectContaining({ userId: 'someone-else' }),
      [],
    );
  });

  it('멤버에게만 그 방의 투표 결과를 읽어 요약에 넘긴다', async () => {
    const results = [{ itemKey: 'kyoto-day', topic: '교토는 며칠째에?', answer: '3일차' }];
    const listClosedResults = vi.fn(async () => results);
    const summarize = vi.fn(async () => ({
      lines: [],
      questions: [],
      analyzedCount: 1,
      status: 'ready' as const,
    }));

    await request(appWith({ summarize }, async () => {}, listClosedResults))
      .post('/ai/summary')
      .send({ ...body, roomId: '7' });
    expect(listClosedResults).toHaveBeenCalledWith(7);
    expect(summarize).toHaveBeenCalledWith('user-1', expect.anything(), results);

    listClosedResults.mockClear();
    const left = await request(
      appWith({ summarize }, async () => Promise.reject(roomNotFound()), listClosedResults),
    )
      .post('/ai/summary')
      .send({ ...body, roomId: '7' });
    expect(left.status).toBe(404);
    expect(listClosedResults).not.toHaveBeenCalled();
  });

  it('멤버는 요약을 받고, 방을 나가면 404 이고 요약하지 않는다', async () => {
    const summary = {
      lines: ['오사카'],
      questions: [],
      analyzedCount: 1,
      status: 'ready' as const,
    };
    const summarize = vi.fn(async () => summary);
    const activeUserIds = new Set(['user-1']);
    const assertMember = vi.fn(async (userId: string) => {
      if (!activeUserIds.has(userId)) throw roomNotFound();
    });
    const app = appWith({ summarize }, assertMember);
    const requestSummary = () =>
      request(app)
        .post('/ai/summary')
        .send({ ...body, roomId: '1' });

    const memberRes = await requestSummary();
    expect(memberRes.status).toBe(200);
    expect(memberRes.body).toEqual(summary);
    expect(assertMember).toHaveBeenCalledWith('user-1', 1);

    activeUserIds.delete('user-1');
    const leftRes = await requestSummary();
    expect(leftRes.status).toBe(404);
    expect(leftRes.body.error.code).toBe('ROOM_NOT_FOUND');
    expect(summarize).toHaveBeenCalledOnce();
  });

  it('아직 DB 에 없는 새 방은 멤버 확인 없이 요약한다', async () => {
    const summarize = vi.fn(async () => ({
      lines: [],
      questions: [],
      analyzedCount: 1,
      status: 'ready' as const,
    }));
    const assertMember = vi.fn(async () => {
      throw roomNotFound();
    });
    const res = await request(appWith({ summarize }, assertMember))
      .post('/ai/summary')
      .send({ ...body, roomId: 'new' });
    expect(res.status).toBe(200);
    expect(assertMember).not.toHaveBeenCalled();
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

describe('POST /ai/reply', () => {
  it('방 제목이 비어 있어도 질문에 답한다', async () => {
    const reply = vi.fn(async () => '좋아요');
    const res = await request(appWith({ reply })).post('/ai/reply').send({
      roomTitle: '   ',
      messages: [],
      summaryLines: [],
      history: [],
      text: '뭐부터 정하면 돼?',
    });
    expect(res.status).toBe(200);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const [payload] = reply.mock.calls[0] as unknown as [{ roomTitle: string }];
    expect(payload.roomTitle).toBe('채팅방');
  });

  it('단체 대화가 없어도 질문에 답한다', async () => {
    const res = await request(appWith({ reply: async () => '좋아요' }))
      .post('/ai/reply')
      .send({
        roomTitle: '새 방',
        messages: [],
        summaryLines: [],
        history: [],
        text: '뭐부터 정하면 돼?',
      });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ text: '좋아요' });
  });

  it('2000자를 넘긴 글과 300개를 넘긴 대화도 받는다', async () => {
    const reply = vi.fn(async () => 'ok');
    const longText = '가'.repeat(2001);
    const messages = Array.from({ length: 301 }, (_, index) => ({
      author: '민지',
      text: index === 300 ? longText : `의견 ${index + 1}`,
    }));

    const res = await request(appWith({ reply })).post('/ai/reply').send({
      roomTitle: '일본 여행 방',
      messages,
      summaryLines: [],
      history: [],
      text: '요약해줘',
    });

    expect(res.status).toBe(200);
    expect(reply).toHaveBeenCalledOnce();
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const [payload] = reply.mock.calls[0] as unknown as [{ messages: { text: string }[] }];
    expect(payload.messages).toHaveLength(300);
    expect(payload.messages[0]?.text).toBe('의견 2');
    expect(payload.messages.at(-1)?.text).toHaveLength(2000);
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

describe('/ai 로그인', () => {
  it.each(['/ai/summary', '/ai/reply', '/ai/suggestions'])(
    '%s 는 토큰이 없으면 401',
    async (path) => {
      const { app } = createTestApp();
      const res = await request(app).post(path).send(body);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('AUTH_REQUIRED');
    },
  );
});
