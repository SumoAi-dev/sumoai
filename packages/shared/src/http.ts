// client 와 api 가 같이 쓰는 HTTP 응답 타입.

export type HealthResponse = {
  ok: true;
  service: 'api';
  time: string;
};

// 실패 응답의 code. 앱은 message 가 아니라 code 로 분기한다.
export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_GOOGLE_TOKEN'
  | 'GOOGLE_AUTH_NOT_CONFIGURED'
  | 'UNAUTHORIZED'
  | 'INVALID_REFRESH_TOKEN'
  | 'USER_NOT_FOUND'
  | 'OUTDATED_TERMS'
  | 'INTERNAL_ERROR';

// 실패 응답 모양 (4xx · 5xx)
export type ApiErrorResponse = {
  error: {
    code: ApiErrorCode;
    message: string;
  };
};
