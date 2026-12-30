import type { RequestHandler } from 'express';
import { HttpError } from '#common/errors/http-error.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type { UserRepository } from '#repositories';
import { getAuthUserId } from './require-auth.middleware.ts';

type Deps = {
  userRepository: Pick<UserRepository, 'findById'>;
};

// 관리자만 쓰는 경로 앞에 requireAuth 다음으로 붙인다. 예: router.get('/ping', requireAuth, requireAdmin, handler)
// 토큰에 적힌 값을 믿지 않고 요청마다 DB 의 role 을 본다. 그래서 관리자에서 빼면 다음 요청부터 바로 막힌다.
export function createRequireAdmin({ userRepository }: Deps): RequestHandler {
  return async (_req, res, next) => {
    const user = await userRepository.findById(parseUserId(getAuthUserId(res)));
    // 탈퇴해도 role 은 남으므로 deletedAt 도 본다
    if (user?.role !== 'admin' || user.deletedAt !== null) {
      throw new HttpError(403, 'FORBIDDEN', '관리자만 쓸 수 있습니다.');
    }
    next();
  };
}
