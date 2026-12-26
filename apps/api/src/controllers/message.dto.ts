import { MESSAGE_MAX_LENGTH, type MessageSendRequest } from '@sumo-ai/shared';
import { z } from 'zod';
import { roomIdSchema } from './room.dto.ts';

// 앞뒤 공백은 빼고 저장한다. 공백만 있는 메시지는 받지 않는다.
export const messageSendSchema = z.object({
  roomId: roomIdSchema,
  content: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH),
  clientMessageId: z.uuid(),
}) satisfies z.ZodType<
  { roomId: number; content: string; clientMessageId: string },
  MessageSendRequest
>;
