// 로그인 · 토큰 API 의 요청 · 응답 타입. client 와 api 가 같이 쓴다.
import type { AgreeConsentsRequest } from './user.ts';

export type UserRole = 'user' | 'admin';

// 가입한 방법. 한 계정은 가입한 방법으로만 로그인한다.
export type LoginProvider = 'google' | 'email';

export type AuthUser = {
  // DB 의 bigint id 를 문자열로 보낸다 (예: "12")
  id: string;
  // 구글 · 이메일 로그인은 항상 있다. 나중에 다른 로그인을 붙이면 없을 수 있다
  email: string | null;
  nickname: string;
  photoUrl: string | null;
  // 앱은 이 값으로 화면만 나눈다. 진짜로 막는 것은 서버의 requireAdmin 이다
  role: UserRole;
  loginProvider: LoginProvider;
};

// 앱은 accessToken 을 요청 헤더(Authorization: Bearer ...)에 넣고,
// 401 을 받으면 refreshToken 으로 POST /auth/refresh 를 불러 새 토큰을 받는다.
export type AuthTokens = {
  accessToken: string;
  // accessToken 이 몇 초 뒤 만료되는지
  accessTokenExpiresIn: number;
  // 쓸 때마다 새것으로 바뀐다. 이전 값은 다시 쓸 수 없다.
  refreshToken: string;
};

// POST /auth/google
export type GoogleLoginRequest = {
  // 앱이 구글 로그인으로 받은 ID 토큰
  idToken: string;
};

export type GoogleLoginResponse = AuthTokens & {
  user: AuthUser;
  // false 면 약관 동의 화면을 보여 준다
  hasAgreedTerms: boolean;
};

// 로그인 응답은 로그인 방법(구글 · 이메일 · 개발용)과 상관없이 모양이 같다
export type LoginResponse = GoogleLoginResponse;

// 이메일은 항상 이 값으로 비교하고 저장한다. 'Jae@Example.com ' 과 'jae@example.com' 은 같은 이메일이다.
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const EMAIL_MAX_LENGTH = 254;
const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/;

// 앱(입력할 때)과 서버(저장할 때)가 같은 규칙으로 검사한다.
export function isValidEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  return normalized.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(normalized);
}

export const EMAIL_INVALID_MESSAGE = '이메일 주소를 확인해 주세요.';

// 비밀번호 규칙: 8자 이상, 영문과 숫자를 모두 포함. 아주 긴 값으로 서버를 느리게 하지 못하게 최대 길이도 둔다.
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_RULE_MESSAGE = `${PASSWORD_MIN_LENGTH}자 이상, 영문과 숫자를 섞어 주세요`;

export function isValidPassword(password: string): boolean {
  return (
    password.length >= PASSWORD_MIN_LENGTH &&
    password.length <= PASSWORD_MAX_LENGTH &&
    /[a-zA-Z]/.test(password) &&
    /[0-9]/.test(password)
  );
}

// POST /auth/login → LoginResponse. 틀리면 401 LOGIN_FAILED, 여러 번 틀리면 429 TOO_MANY_REQUESTS
export type EmailLoginRequest = {
  email: string;
  password: string;
};

// 메일로 보내는 인증번호의 자릿수
export const EMAIL_CODE_LENGTH = 6;

// POST /auth/signup/code: 가입할 이메일로 인증번호를 보낸다
export type SignupCodeRequest = {
  email: string;
};

export type SignupCodeResponse = {
  // 인증번호를 쓸 수 있는 시간(초)
  expiresIn: number;
  // 이 시간(초)이 지나야 다시 보낼 수 있다
  resendIn: number;
};

// POST /auth/signup/verify: 인증번호를 확인하고, 가입할 때 한 번만 쓰는 확인표를 받는다
export type VerifySignupCodeRequest = {
  email: string;
  code: string;
};

export type VerifySignupCodeResponse = {
  signupToken: string;
};

// POST /auth/signup → 201 LoginResponse. 이메일은 확인표에 묶여 있어서 따로 보내지 않는다.
export type SignupRequest = AgreeConsentsRequest & {
  signupToken: string;
  name: string;
  password: string;
};

// POST /auth/refresh
export type RefreshTokenRequest = {
  refreshToken: string;
};

export type RefreshTokenResponse = AuthTokens;

// POST /auth/logout
export type LogoutRequest = {
  refreshToken: string;
};

// GET /auth/me
export type MeResponse = {
  user: AuthUser;
  hasAgreedTerms: boolean;
};

// 개발용 로그인. 서버에 DEV_LOGIN_ENABLED=true 일 때만 있다 (없으면 404).
// GET /auth/dev-users: 개발용 로그인으로 고를 수 있는 사용자 (시드 데이터의 재영 · 민지 · 수환 · 지우 …)
// 시드를 다시 넣으면 id 가 바뀌므로, 앱은 이 목록을 받아 id 를 쓴다.
export type DevUser = {
  id: string;
  nickname: string;
  // 시드 사용자를 이름 대신 고정된 값으로 고를 때 쓴다 (예: 'seed-1' = 재영)
  providerUserId: string;
};

export type DevUsersResponse = {
  users: DevUser[];
};

// POST /auth/dev-login → 응답은 구글 로그인(GoogleLoginResponse)과 같다
export type DevLoginRequest = {
  userId: string;
};
