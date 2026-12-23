import type { ApiErrorCode } from '@sumo-ai/shared';

// 응답 상태 코드와 앱이 구분할 code 를 함께 담는 에러.
// service · middleware 에서 throw 하면 error-handler.middleware.ts 가 같은 모양으로 응답한다.
export class HttpError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}
