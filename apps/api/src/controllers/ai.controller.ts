import type { AiReplyResponse, AiSuggestionsResponse, AiSummaryResponse } from '@sumo-ai/shared';
import { MAX_AI_CHAT_MESSAGES, MAX_AI_TEXT_LENGTH, MAX_SUMMARY_LINES } from '@sumo-ai/shared';
import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError } from '#common/errors/http-error.util.ts';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import { getAuthUserId } from '#middlewares';
import type { AiService, ClosedVoteResult, RoomService, VoteService } from '#services';
import { roomIdSchema } from './room.dto.ts';

// 한 번에 넘기는 대화 양을 막는다. 너무 길면 비용 · 시간이 커진다.
// 긴 글 · 많은 메시지는 거절하지 않고 잘라서, 이후 요청이 계속 실패하지 않게 한다.
const text = z
  .string()
  .trim()
  .min(1)
  .transform((value) => value.slice(0, MAX_AI_TEXT_LENGTH));
const roomTitle = z
  .string()
  .trim()
  .transform((value) => (value || '채팅방').slice(0, MAX_AI_TEXT_LENGTH));
const chatMessage = z.object({ author: text, text });
const chatLog = z.array(chatMessage).transform((messages) => messages.slice(-MAX_AI_CHAT_MESSAGES));
// 자동 요약은 id 로 새 메시지를 세므로 요약 요청에는 id 가 꼭 있어야 한다.
const summaryChatLog = z
  .array(chatMessage.extend({ id: z.string().regex(/^\d{1,19}$/) }))
  .min(1)
  .transform((messages) => messages.slice(-MAX_AI_CHAT_MESSAGES));
const filledChatLog = chatLog.pipe(z.array(chatMessage).min(1));

// 요약에 넣는 고른 답 수. 넘으면 오래된 것부터 뺀다.
const MAX_DECISIONS = 50;

const SummaryBody = z.object({
  roomTitle,
  messages: summaryChatLog,
  roomId: z.string().trim().min(1).max(100).optional(),
  trigger: z.enum(['manual', 'auto']).optional(),
  decisions: z
    .array(z.object({ itemKey: text, chip: text, label: text }))
    .transform((decisions) => decisions.slice(-MAX_DECISIONS))
    .optional(),
});

const ReplyBody = z.object({
  roomTitle,
  messages: chatLog,
  summaryLines: z.array(z.string().max(MAX_AI_TEXT_LENGTH)).max(MAX_SUMMARY_LINES),
  history: z.array(z.object({ role: z.enum(['user', 'ai']), text })).max(50),
  text,
});

const SuggestionsBody = z.object({ roomTitle, messages: filledChatLog });

type Deps = {
  aiService: AiService;
  roomService: Pick<RoomService, 'assertMember'>;
  voteService: Pick<VoteService, 'listClosedResults'>;
  requireAuth: RequestHandler;
};

export class AiController {
  readonly router = Router();

  constructor({ aiService, roomService, voteService, requireAuth }: Deps) {
    // AI 는 서버 계정의 크레딧을 쓰므로 로그인한 사용자만 부른다.
    this.router.use(requireAuth);

    this.router.post(
      '/summary',
      asyncHandler(async (req, res) => {
        const body = SummaryBody.parse(req.body);
        // userId 는 본문이 아니라 로그인 토큰에서 꺼낸다.
        const userId = getAuthUserId(res);
        // 방을 나간 사람은 예전에 만든 정리본도 받지 못한다. 정리본은 사용자별이라 남은 멤버의 것은 그대로다.
        // 새 방 화면('new')과 예시 방처럼 DB 에 없는 방은 id 가 숫자가 아니라서 확인하지 않는다.
        const room = roomIdSchema.safeParse(body.roomId);
        let voteResults: ClosedVoteResult[] = [];
        if (room.success) {
          await roomService.assertMember(userId, room.data);
          // 투표 결과는 멤버인지 확인한 뒤에만 읽는다.
          voteResults = await voteService.listClosedResults(room.data);
        }
        const summary: AiSummaryResponse = await aiService
          .summarize(userId, body, voteResults)
          .catch(aiFailed);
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
