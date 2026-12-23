import type {
  DevLoginRequest,
  GoogleLoginRequest,
  LogoutRequest,
  RefreshTokenRequest,
} from '@sumo-ai/shared';
import { z } from 'zod';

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

// 개발용 로그인: 사용자 id (숫자 문자열)
export const devLoginSchema = z.object({
  userId: z.string().regex(/^\d+$/),
}) satisfies z.ZodType<DevLoginRequest>;
