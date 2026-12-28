import type { RoomJoinRequest } from '@sumo-ai/shared';
import { z } from 'zod';

const ROOM_ID_PATTERN = /^[1-9]\d*$/;

// 방 id 는 앱과 문자열로 주고받고, 서버 안에서는 number 로 쓴다.
export const roomIdSchema = z
  .string()
  .regex(ROOM_ID_PATTERN)
  .transform(Number)
  .refine(Number.isSafeInteger);

export const roomJoinSchema = z.object({
  roomId: roomIdSchema,
}) satisfies z.ZodType<{ roomId: number }, RoomJoinRequest>;

// 주소의 방 id. 예) /rooms/1/members/me
export const roomParamsSchema = z.object({ roomId: roomIdSchema });
