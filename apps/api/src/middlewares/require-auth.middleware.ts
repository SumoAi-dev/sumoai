import type { RequestHandler, Response } from 'express';
import { HttpError } from '#common/errors/http-error.util.ts';
import type { TokenProvider } from '#providers';

const BEARER_PREFIX = 'Bearer ';

type Deps = { tokenProvider: TokenProvider };

// 로그인이 필요한 경로 앞에 붙인다. 예: router.get('/me', requireAuth, handler)
// Authorization: Bearer <액세스 토큰> 을 확인하고, 통과하면 res.locals.userId 에 사용자 id 를 넣는다.
export function createRequireAuth({ tokenProvider }: Deps): RequestHandler {
  return async (req, res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith(BEARER_PREFIX)) {
      throw new HttpError(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
    }

    res.locals.userId = await tokenProvider.verifyAccessToken(header.slice(BEARER_PREFIX.length));
    next();
  };
}

// requireAuth 뒤의 핸들러에서 사용자 id 를 꺼낸다.
export function getAuthUserId(res: Response): string {
  const { userId } = res.locals;
  if (!userId) {
    throw new HttpError(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  }
  return userId;
}
