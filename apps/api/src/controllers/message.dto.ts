import {
  MESSAGE_MAX_LENGTH,
  MESSAGE_PAGE_DEFAULT_LIMIT,
  MESSAGE_PAGE_MAX_LIMIT,
  type MessageSendRequest,
} from '@sumo-ai/shared';
import { z } from 'zod';
import { roomIdSchema } from './room.dto.ts';

// 메시지 id 도 방 id 와 같은 규칙(문자열로 받은 양의 정수)이다.
const messageIdSchema = roomIdSchema;

// 앞뒤 공백은 빼고 저장한다. 공백만 있는 메시지는 받지 않는다.
export const messageSendSchema = z.object({
  roomId: roomIdSchema,
  content: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH),
  clientMessageId: z.uuid(),
}) satisfies z.ZodType<
  { roomId: number; content: string; clientMessageId: string },
  MessageSendRequest
>;

export const messageListParamsSchema = z.object({ roomId: roomIdSchema });

// 주소의 ? 뒤 값은 모두 문자열로 온다. 예) ?before=120&limit=30
export const messageListQuerySchema = z.object({
  before: messageIdSchema.optional(),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MESSAGE_PAGE_MAX_LIMIT)
    .default(MESSAGE_PAGE_DEFAULT_LIMIT),
});
