import {
  REQUIRED_CONSENTS,
  type AgreeConsentsResponse,
  type DevUsersResponse,
  type EmailLoginRequest,
  type GoogleLoginResponse,
  type LoginResponse,
  type MeResponse,
  type RefreshTokenResponse,
  type SignupCodeResponse,
  type SignupRequest,
  type UpdateProfileResponse,
  type VerifySignupCodeRequest,
  type VerifySignupCodeResponse,
} from '@sumo-ai/shared';
import { apiGet, apiRequest } from './client';

// 로그인 · 내 정보 API. 요청 함수는 React 없이 쓸 수 있게 둔다.

// 구글 ID 토큰으로 로그인 (처음이면 서버가 가입까지 한다)
export const postGoogleLogin = (idToken: string) =>
  apiRequest<GoogleLoginResponse>('/auth/google', { method: 'POST', body: { idToken } });

export const postEmailLogin = (body: EmailLoginRequest) =>
  apiRequest<LoginResponse>('/auth/login', { method: 'POST', body });

// 이메일 회원가입: 인증번호 보내기 → 확인 → 필수 약관에 동의하고 가입
export const postSignupCode = (email: string) =>
  apiRequest<SignupCodeResponse>('/auth/signup/code', { method: 'POST', body: { email } });

export const postVerifySignupCode = (body: VerifySignupCodeRequest) =>
  apiRequest<VerifySignupCodeResponse>('/auth/signup/verify', { method: 'POST', body });

export const postSignup = (body: Omit<SignupRequest, 'consents'>) =>
  apiRequest<LoginResponse>('/auth/signup', {
    method: 'POST',
    body: { ...body, consents: REQUIRED_CONSENTS },
  });

// 필수 약관의 현재 버전에 동의
export const postConsents = (accessToken: string) =>
  apiRequest<AgreeConsentsResponse>('/users/me/consents', {
    method: 'POST',
    body: { consents: REQUIRED_CONSENTS },
    accessToken,
  });

// 새 토큰 받기. 쓴 리프레시 토큰은 다시 쓸 수 없어서, 직접 부르지 말고 lib/session.ts 의 tokenStore 를 쓴다.
export const postRefreshToken = (refreshToken: string) =>
  apiRequest<RefreshTokenResponse>('/auth/refresh', { method: 'POST', body: { refreshToken } });

export const postLogout = (refreshToken: string) =>
  apiRequest<void>('/auth/logout', { method: 'POST', body: { refreshToken } });

// 내 정보와 약관 동의 여부. 앱을 다시 켜서 로그인을 되살릴 때 쓴다.
export const getMe = (accessToken: string) => apiRequest<MeResponse>('/auth/me', { accessToken });

export const patchNickname = (accessToken: string, nickname: string) =>
  apiRequest<UpdateProfileResponse>('/users/me', {
    method: 'PATCH',
    body: { nickname },
    accessToken,
  });

export const deleteMe = (accessToken: string) =>
  apiRequest<void>('/users/me', { method: 'DELETE', accessToken });

// 개발용 로그인 (서버가 DEV_LOGIN_ENABLED=true 일 때만 있다. 꺼져 있으면 404)
export const getDevUsers = () => apiGet<DevUsersResponse>('/auth/dev-users');

export const postDevLogin = (userId: string) =>
  apiRequest<GoogleLoginResponse>('/auth/dev-login', { method: 'POST', body: { userId } });
