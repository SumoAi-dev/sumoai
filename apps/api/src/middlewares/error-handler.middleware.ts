import type { ApiErrorResponse } from '@sumo-ai/shared';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '#common/errors/http-error.util.ts';

// express.json() 이 본문을 읽다가 내는 에러 (예: 망가진 JSON, 너무 큰 본문).
// 라우트 전에 일어나서 HttpError · ZodError 가 아니지만, 요청이 잘못된 것이므로 4xx 로 돌려준다.
type BodyParserError = { status: number; type: string };

function isBodyParserError(err: unknown): err is BodyParserError {
  if (typeof err !== 'object' || err === null) {
    return false;
  }
  const status: unknown = Reflect.get(err, 'status');
  const type: unknown = Reflect.get(err, 'type');
  return (
    typeof status === 'number' &&
    status >= 400 &&
    status < 500 &&
    typeof type === 'string' &&
    type.startsWith('entity.')
  );
}

// 라우트에서 던진 에러를 { error: { code, message } } 한 가지 모양으로 응답한다.
// app.ts 에서 모든 라우트 뒤에 붙인다. Express 5 는 async 핸들러의 에러도 여기로 보낸다.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    const body: ApiErrorResponse = {
      error: { code: err.code, message: err.message, details: err.details },
    };
    res.status(err.status).json(body);
    return;
  }

  // 요청 값 검사(zod) 실패: 어느 칸이 왜 틀렸는지 details 로 알려 준다. 예) nickname · "닉네임은 2~10자로 …"
  if (err instanceof ZodError) {
    const body: ApiErrorResponse = {
      error: {
        code: 'VALIDATION_FAILED',
        message: '요청 값이 올바르지 않습니다.',
        details: err.issues.map((issue) => ({
          field: issue.path.join('.'),
          reason: issue.message,
        })),
      },
    };
    res.status(400).json(body);
    return;
  }

  if (isBodyParserError(err)) {
    const body: ApiErrorResponse = {
      error: { code: 'VALIDATION_FAILED', message: '요청 본문을 읽을 수 없습니다.' },
    };
    res.status(err.status).json(body);
    return;
  }

  console.error('[api] 처리하지 못한 에러', err);
  const body: ApiErrorResponse = {
    error: { code: 'INTERNAL_ERROR', message: '잠시 후 다시 시도해 주세요.' },
  };
  res.status(500).json(body);
};
