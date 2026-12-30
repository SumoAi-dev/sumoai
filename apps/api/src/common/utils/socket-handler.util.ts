import type { ApiErrorResponse, SocketAck } from '@sumo-ai/shared';
import { ZodError } from 'zod';
import { HttpError } from '#common/errors/http-error.util.ts';

function toErrorResponse(error: unknown): ApiErrorResponse {
  if (error instanceof HttpError) {
    return { error: { code: error.code, message: error.message, details: error.details } };
  }
  if (error instanceof ZodError) {
    return {
      error: {
        code: 'VALIDATION_FAILED',
        message: '요청 값이 올바르지 않습니다.',
        details: error.issues.map((issue) => ({
          field: issue.path.join('.'),
          reason: issue.message,
        })),
      },
    };
  }
  console.error('[socket] 처리하지 못한 에러', error);
  return { error: { code: 'INTERNAL_ERROR', message: '잠시 후 다시 시도해 주세요.' } };
}

// 소켓 이벤트 핸들러를 감싸서 결과를 ack 로 알려 준다. HTTP 의 asyncHandler + errorHandler 역할이다.
// 소켓 이벤트의 에러는 errorHandler 로 가지 않으므로, 여기서 잡지 않으면 서버가 꺼질 수 있다.
// handler 가 돌려준 객체는 ack 에 함께 담는다. 예) { message } → { ok: true, message }
export function socketHandler<T extends object>(handler: (payload: unknown) => Promise<T | void>) {
  const run = async (payload: unknown): Promise<SocketAck> => {
    try {
      const result = await handler(payload);
      return { ok: true, ...result };
    } catch (error) {
      return { ok: false, ...toErrorResponse(error) };
    }
  };

  // 앱이 ack 없이 보낼 수도 있어서, 함수일 때만 부른다.
  return (payload: unknown, ack: unknown) => {
    void (async () => {
      const result = await run(payload);
      if (typeof ack === 'function') {
        ack(result);
      }
    })();
  };
}
