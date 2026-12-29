// 로그인 · 토큰 API 의 요청 · 응답 타입. client 와 api 가 같이 쓴다.

export type AuthUser = {
  // DB 의 bigint id 를 문자열로 보낸다 (예: "12")
  id: string;
  // 구글은 항상 있지만, 나중에 다른 로그인을 붙이면 없을 수 있다
  email: string | null;
  nickname: string;
  photoUrl: string | null;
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

// 이메일 회원가입 규칙. 앱(입력할 때)과 서버(저장할 때)가 같이 쓴다.
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 100;
const EMAIL_MAX_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@:,]+@[^\s@:,]+\.[^\s@:,]+$/;

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length <= EMAIL_MAX_LENGTH && EMAIL_PATTERN.test(trimmed);
}

// POST /auth/login → 응답은 구글 로그인(GoogleLoginResponse)과 같다
export type EmailLoginRequest = {
  email: string;
  password: string;
};

// POST /auth/signup → 응답은 구글 로그인(GoogleLoginResponse)과 같다
export type SignupRequest = EmailLoginRequest & {
  nickname: string;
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
