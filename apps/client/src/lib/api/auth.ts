import {
  REQUIRED_CONSENTS,
  type AgreeConsentsResponse,
  type GoogleLoginResponse,
  type UpdateProfileResponse,
} from '@sumo-ai/shared';
import { apiRequest } from './client';

// 로그인 · 내 정보 API. 요청 함수는 React 없이 쓸 수 있게 둔다.

// 구글 ID 토큰으로 로그인 (처음이면 서버가 가입까지 한다)
export const postGoogleLogin = (idToken: string) =>
  apiRequest<GoogleLoginResponse>('/auth/google', { method: 'POST', body: { idToken } });

// 필수 약관의 현재 버전에 동의
export const postConsents = (accessToken: string) =>
  apiRequest<AgreeConsentsResponse>('/users/me/consents', {
    method: 'POST',
    body: { consents: REQUIRED_CONSENTS },
    accessToken,
  });

export const postLogout = (refreshToken: string) =>
  apiRequest<void>('/auth/logout', { method: 'POST', body: { refreshToken } });

export const patchNickname = (accessToken: string, nickname: string) =>
  apiRequest<UpdateProfileResponse>('/users/me', {
    method: 'PATCH',
    body: { nickname },
    accessToken,
  });

export const deleteMe = (accessToken: string) =>
  apiRequest<void>('/users/me', { method: 'DELETE', accessToken });
