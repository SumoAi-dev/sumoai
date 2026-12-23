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
