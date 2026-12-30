import type { CreateRoomRequest, RoomJoinRequest, RoomReadRequest } from '@sumo-ai/shared';
import { z } from 'zod';

const ROOM_ID_PATTERN = /^[1-9]\d*$/;

// 방 id 는 앱과 문자열로 주고받고, 서버 안에서는 number 로 쓴다.
export const roomIdSchema = z
  .string()
  .regex(ROOM_ID_PATTERN)
  .transform(Number)
  .refine(Number.isSafeInteger);

// 메시지 id 도 방 id 와 같은 규칙(문자열로 받은 양의 정수)이다.
export const messageIdSchema = roomIdSchema;

export const roomJoinSchema = z.object({
  roomId: roomIdSchema,
}) satisfies z.ZodType<{ roomId: number }, RoomJoinRequest>;

// 주소의 방 id. 예) /rooms/1/members/me
export const roomParamsSchema = z.object({ roomId: roomIdSchema });

export const roomReadSchema = z.object({
  messageId: messageIdSchema,
}) satisfies z.ZodType<{ messageId: number }, RoomReadRequest>;

export const roomTitleSchema = z.object({
  title: z.string().trim().min(1).max(30),
}) satisfies z.ZodType<CreateRoomRequest>;
