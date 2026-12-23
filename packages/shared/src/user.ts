// 내 정보(사용자) API 의 요청 · 응답 타입. client 와 api 가 같이 쓴다.
import type { AuthUser } from './auth.ts';

// 필수 약관 종류. 앱의 약관 동의 화면(이용약관 · 개인정보 수집 · 이용)과 같다.
export type ConsentType = 'terms' | 'privacy';

// 닉네임 길이 (앞뒤 공백을 뺀 뒤)
export const NICKNAME_MIN_LENGTH = 1;
export const NICKNAME_MAX_LENGTH = 20;

// POST /users/me/consents
// 앱이 보여 준 약관의 종류 · 버전을 보낸다. 서버의 현재 버전과 다르면 409 OUTDATED_TERMS.
export type AgreeConsentsRequest = {
  consents: { type: ConsentType; version: string }[];
};

export type AgreeConsentsResponse = {
  hasAgreedTerms: boolean;
};

// PATCH /users/me
export type UpdateProfileRequest = {
  nickname: string;
};

export type UpdateProfileResponse = {
  user: AuthUser;
};

// DELETE /users/me → 204 (내용 없음)
