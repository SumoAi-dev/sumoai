import { REPORT_REASONS, type CreateReportRequest } from '@sumo-ai/shared';
import { z } from 'zod';

const MAX_CONTENT_LENGTH = 2000;

// 긴 AI 답변이 신고 대상이나 앞뒤 대화에 있어도 신고는 받는다. 넘는 부분만 잘라 저장한다.
const clip = (content: string) => content.slice(0, MAX_CONTENT_LENGTH);

const line = z.object({
  author: z.string().trim().max(40),
  content: z.string().trim().transform(clip),
});

export const createReportSchema = z.object({
  targetType: z.enum(['message', 'ai_message']),
  reason: z.enum(REPORT_REASONS),
  roomTitle: z.string().trim().min(1).max(100),
  clientTargetId: z.string().trim().min(1).max(100),
  author: z.string().trim().min(1).max(40),
  content: z.string().trim().min(1).transform(clip),
  before: z.array(line).max(10),
  after: z.array(line).max(10),
}) satisfies z.ZodType<CreateReportRequest>;

export const reportIdSchema = z.object({
  id: z.string().regex(/^\d+$/),
});
