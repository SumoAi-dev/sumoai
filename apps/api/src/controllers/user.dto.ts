import {
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
  type AgreeConsentsRequest,
  type UpdateProfileRequest,
} from '@sumo-ai/shared';
import { z } from 'zod';

// 요청 body 검사. 모양은 @sumo-ai/shared 의 요청 타입과 같아야 한다.
export const agreeConsentsSchema = z.object({
  consents: z
    .array(
      z.object({
        type: z.enum(['terms', 'privacy']),
        version: z.string().min(1),
      }),
    )
    .min(1),
}) satisfies z.ZodType<AgreeConsentsRequest>;

// 앞뒤 공백을 빼고 길이를 검사한다. 저장도 공백을 뺀 값으로 한다.
export const updateProfileSchema = z.object({
  nickname: z.string().trim().min(NICKNAME_MIN_LENGTH).max(NICKNAME_MAX_LENGTH),
}) satisfies z.ZodType<UpdateProfileRequest>;
