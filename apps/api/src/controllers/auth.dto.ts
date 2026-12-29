import {
  getNicknameProblem,
  isValidEmail,
  NICKNAME_PROBLEM_MESSAGES,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type DevLoginRequest,
  type EmailLoginRequest,
  type GoogleLoginRequest,
  type LogoutRequest,
  type RefreshTokenRequest,
  type SignupRequest,
} from '@sumo-ai/shared';
import { z } from 'zod';

// 요청 body 검사. 모양은 @sumo-ai/shared 의 요청 타입과 같아야 한다.
export const googleLoginSchema = z.object({
  idToken: z.string().min(1),
}) satisfies z.ZodType<GoogleLoginRequest>;

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine(isValidEmail, '이메일 형식으로 입력해 주세요');

// 비밀번호 길이를 막아 두어 아주 긴 값으로 서버를 바쁘게 하지 못하게 한다.
export const emailLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
}) satisfies z.ZodType<EmailLoginRequest>;

export const signupSchema = z.object({
  email: emailSchema,
  password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
  nickname: z
    .string()
    .trim()
    .superRefine((nickname, ctx) => {
      const problem = getNicknameProblem(nickname);
      if (problem) {
        ctx.addIssue({ code: 'custom', message: NICKNAME_PROBLEM_MESSAGES[problem] });
      }
    }),
}) satisfies z.ZodType<SignupRequest>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
}) satisfies z.ZodType<RefreshTokenRequest>;

export const logoutSchema = z.object({
  refreshToken: z.string().min(1),
}) satisfies z.ZodType<LogoutRequest>;

// 개발용 로그인: 사용자 id (숫자 문자열)
export const devLoginSchema = z.object({
  userId: z.string().regex(/^\d+$/),
}) satisfies z.ZodType<DevLoginRequest>;
