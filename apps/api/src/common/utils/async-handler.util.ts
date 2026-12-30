import type { NextFunction, Request, RequestHandler, Response } from 'express';

type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;

// async 라우트 핸들러를 감싸서, 실패하면 next(에러) 로 넘긴다.
// 그러면 error-handler.middleware.ts 가 { error: { code, message } } 로 응답한다.
export function asyncHandler(handler: AsyncHandler): RequestHandler {
  return async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (error) {
      next(error);
    }
  };
}
