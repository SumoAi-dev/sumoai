import { REPORT_REASONS, type CreateReportRequest } from '@sumo-ai/shared';
import { z } from 'zod';

const line = z.object({
  author: z.string().trim().max(40),
  content: z.string().trim().max(2000),
});

export const createReportSchema = z.object({
  targetType: z.enum(['message', 'ai_message']),
  reason: z.enum(REPORT_REASONS),
  roomTitle: z.string().trim().min(1).max(100),
  clientTargetId: z.string().trim().min(1).max(100),
  author: z.string().trim().min(1).max(40),
  content: z.string().trim().min(1).max(2000),
  before: z.array(line).max(10),
  after: z.array(line).max(10),
}) satisfies z.ZodType<CreateReportRequest>;

export const reportIdSchema = z.object({
  id: z.string().regex(/^\d+$/),
});
