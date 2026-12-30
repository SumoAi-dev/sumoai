import {
  getNicknameProblem,
  NICKNAME_PROBLEM_MESSAGES,
  type AgreeConsentsRequest,
  type UpdateProfileRequest,
} from '@sumo-ai/shared';
import { z } from 'zod';

// 요청 body 검사. 모양은 @sumo-ai/shared 의 요청 타입과 같아야 한다.
export const agreeConsentsSchema = z.object({
  consents: z
    .array(
      z.object({
        type: z.enum(['age', 'terms', 'privacy', 'ai_processing']),
        version: z.string().min(1),
      }),
    )
    .min(1),
}) satisfies z.ZodType<AgreeConsentsRequest>;

// 앞뒤 공백을 빼고 닉네임 규칙(2~10자, 한글 · 영문 · 숫자)으로 검사한다. 저장도 공백을 뺀 값으로 한다.
// 틀리면 VALIDATION_FAILED 의 details 에 { field: 'nickname', reason: 앱과 같은 문구 } 가 들어간다.
export const nicknameSchema = z
  .string()
  .trim()
  .superRefine((nickname, ctx) => {
    const problem = getNicknameProblem(nickname);
    if (problem) {
      ctx.addIssue({ code: 'custom', message: NICKNAME_PROBLEM_MESSAGES[problem] });
    }
  });

export const updateProfileSchema = z.object({
  nickname: nicknameSchema,
}) satisfies z.ZodType<UpdateProfileRequest>;
