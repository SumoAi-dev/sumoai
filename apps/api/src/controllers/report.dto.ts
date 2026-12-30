import { REPORT_REASONS, type CreateReportRequest } from '@sumo-ai/shared';
import { z } from 'zod';
import type { CreateReportInput } from '#services';
import { roomIdSchema } from './room.dto.ts';

const MAX_CONTENT_LENGTH = 2000;

// 긴 AI 답변이 신고 대상이나 앞뒤 대화에 있어도 신고는 받는다. 넘는 부분만 잘라 저장한다.
const clip = (content: string) => content.slice(0, MAX_CONTENT_LENGTH);

const line = z.object({
  author: z.string().trim().max(40),
  content: z.string().trim().transform(clip),
});

export const createReportSchema = z.discriminatedUnion('targetType', [
  z.object({
    targetType: z.literal('message'),
    reason: z.enum(REPORT_REASONS),
    roomId: roomIdSchema,
    // 메시지 id 도 방 id 와 같은 규칙(문자열로 받은 양의 정수)이다.
    messageId: roomIdSchema,
  }),
  z.object({
    targetType: z.literal('ai_message'),
    reason: z.enum(REPORT_REASONS),
    roomId: roomIdSchema,
    clientTargetId: z.string().trim().min(1).max(100),
    content: z.string().trim().min(1).transform(clip),
    before: z.array(line).max(10),
    after: z.array(line).max(10),
  }),
]) satisfies z.ZodType<CreateReportInput, CreateReportRequest>;

export const reportIdSchema = z.object({
  id: z.string().regex(/^\d+$/),
});
