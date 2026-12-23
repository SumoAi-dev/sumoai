import type { ApiErrorResponse } from '@sumo-ai/shared';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '#common/errors/http-error.util.ts';

// 라우트에서 던진 에러를 { error: { code, message } } 한 가지 모양으로 응답한다.
// app.ts 에서 모든 라우트 뒤에 붙인다. Express 5 는 async 핸들러의 에러도 여기로 보낸다.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    const body: ApiErrorResponse = { error: { code: err.code, message: err.message } };
    res.status(err.status).json(body);
    return;
  }

  if (err instanceof ZodError) {
    const body: ApiErrorResponse = {
      error: { code: 'VALIDATION_ERROR', message: '요청 값이 올바르지 않습니다.' },
    };
    res.status(400).json(body);
    return;
  }

  if (isClientBodyError(err)) {
    const body: ApiErrorResponse = {
      error: { code: 'VALIDATION_ERROR', message: '요청 값이 올바르지 않습니다.' },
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

function isClientBodyError(err: unknown): err is { status: number } {
  if (typeof err !== 'object' || err === null || !('status' in err) || !('type' in err)) {
    return false;
  }
  const status = err.status;
  const type = err.type;
  return (
    (status === 400 && type === 'entity.parse.failed') ||
    (status === 413 && type === 'entity.too.large')
  );
}
