import type { ApiErrorCode, ApiErrorDetail } from '@sumo-ai/shared';

// 응답 상태 코드와 앱이 구분할 code 를 함께 담는 에러.
// service · middleware 에서 throw 하면 error-handler.middleware.ts 가 같은 모양으로 응답한다.
export class HttpError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  // 입력 오류일 때 칸별 이유 (VALIDATION_FAILED)
  readonly details?: ApiErrorDetail[];

  constructor(status: number, code: ApiErrorCode, message: string, details?: ApiErrorDetail[]) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
