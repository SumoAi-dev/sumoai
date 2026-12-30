import {
  EMAIL_CODE_LENGTH,
  EMAIL_INVALID_MESSAGE,
  isValidEmail,
  isValidPassword,
  PASSWORD_MAX_LENGTH,
  PASSWORD_RULE_MESSAGE,
  type DevLoginRequest,
  type EmailLoginRequest,
  type GoogleLoginRequest,
  type LogoutRequest,
  type RefreshTokenRequest,
  type SignupCodeRequest,
  type SignupRequest,
  type VerifySignupCodeRequest,
} from '@sumo-ai/shared';
import { z } from 'zod';
import { agreeConsentsSchema, nicknameSchema } from './user.dto.ts';

const emailSchema = z.string().refine(isValidEmail, EMAIL_INVALID_MESSAGE);

// 요청 body 검사. 모양은 @sumo-ai/shared 의 요청 타입과 같아야 한다.
export const googleLoginSchema = z.object({
  idToken: z.string().min(1),
}) satisfies z.ZodType<GoogleLoginRequest>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
}) satisfies z.ZodType<RefreshTokenRequest>;

export const logoutSchema = z.object({
  refreshToken: z.string().min(1),
}) satisfies z.ZodType<LogoutRequest>;

// 로그인할 때는 비밀번호 규칙을 검사하지 않는다 (규칙에 안 맞으면 어차피 틀린 비밀번호다). 너무 긴 값만 막는다.
export const emailLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
}) satisfies z.ZodType<EmailLoginRequest>;

export const signupCodeSchema = z.object({
  email: emailSchema,
}) satisfies z.ZodType<SignupCodeRequest>;

export const verifySignupCodeSchema = z.object({
  email: emailSchema,
  code: z.string().regex(new RegExp(`^\\d{${EMAIL_CODE_LENGTH}}$`)),
}) satisfies z.ZodType<VerifySignupCodeRequest>;

// 여기 없는 칸(예: role)을 보내도 zod 가 버린다. 가입으로는 관리자가 될 수 없다.
export const signupSchema = z.object({
  signupToken: z.string().min(1),
  name: nicknameSchema,
  password: z.string().refine(isValidPassword, PASSWORD_RULE_MESSAGE),
  consents: agreeConsentsSchema.shape.consents,
}) satisfies z.ZodType<SignupRequest>;

// 개발용 로그인: 사용자 id (숫자 문자열)
export const devLoginSchema = z.object({
  userId: z.string().regex(/^\d+$/),
}) satisfies z.ZodType<DevLoginRequest>;
