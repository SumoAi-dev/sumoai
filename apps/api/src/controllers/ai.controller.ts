import type { AiReplyResponse, AiSuggestionsResponse, AiSummaryResponse } from '@sumo-ai/shared';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '#common/errors/http-error.util.ts';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import type { AiService } from '#services';

// 한 번에 넘기는 대화 양을 막는다. 너무 길면 비용 · 시간이 커진다.
const MAX_CHAT_MESSAGES = 300;
const MAX_TEXT_LENGTH = 2000;

const text = z.string().trim().min(1).max(MAX_TEXT_LENGTH);
const chatLog = z
  .array(z.object({ author: text, text }))
  .min(1)
  .max(MAX_CHAT_MESSAGES);

const SummaryBody = z.object({
  roomTitle: text,
  messages: chatLog,
  roomId: z.string().trim().min(1).max(100).optional(),
  trigger: z.enum(['manual', 'auto']).optional(),
});

const ReplyBody = z.object({
  roomTitle: text,
  messages: chatLog,
  summaryLines: z.array(z.string().max(MAX_TEXT_LENGTH)).max(10),
  history: z.array(z.object({ role: z.enum(['user', 'ai']), text })).max(50),
  text,
});

const SuggestionsBody = z.object({ roomTitle: text, messages: chatLog });

type Deps = { aiService: AiService };

export class AiController {
  readonly router = Router();

  constructor({ aiService }: Deps) {
    this.router.post(
      '/summary',
      asyncHandler(async (req, res) => {
        const body = SummaryBody.parse(req.body);
        const summary: AiSummaryResponse = await aiService.summarize(body).catch(aiFailed);
        res.json(summary);
      }),
    );

    this.router.post(
      '/reply',
      asyncHandler(async (req, res) => {
        const body = ReplyBody.parse(req.body);
        const answer = await aiService.reply(body).catch(aiFailed);
        res.json({ text: answer } satisfies AiReplyResponse);
      }),
    );

    this.router.post(
      '/suggestions',
      asyncHandler(async (req, res) => {
        const body = SuggestionsBody.parse(req.body);
        const suggestions = await aiService.suggestMessages(body).catch(aiFailed);
        res.json({ suggestions } satisfies AiSuggestionsResponse);
      }),
    );
  }
}

// 키 없음 · 한도 · 거절처럼 AI 가 답을 못 만든 경우. 자세한 내용은 서버 로그에만 남긴다.
export function aiFailed(error: unknown): never {
  console.error('[ai]', error);
  throw new HttpError(502, 'AI_FAILED', 'AI 가 답하지 못했어요');
}
