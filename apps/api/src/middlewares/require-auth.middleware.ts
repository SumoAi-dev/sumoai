import type { RequestHandler, Response } from 'express';
import { HttpError } from '#common/errors/http-error.util.ts';
import type { TokenProvider } from '#providers';
import type { UserRepository } from '#repositories';
import { parseUserId } from '#common/utils/user-id.util.ts';

// "Bearer <토큰>". 인증 방식 이름(Bearer)은 대소문자를 가리지 않는다 (RFC 9110). 토큰은 그대로 쓴다.
const BEARER_HEADER_PATTERN = /^bearer\s+(\S+)$/i;

type Deps = {
  tokenProvider: TokenProvider;
  userRepository: Pick<UserRepository, 'findById'>;
};

// 로그인이 필요한 경로 앞에 붙인다. 예: router.get('/me', requireAuth, handler)
// Authorization: Bearer <액세스 토큰> 을 확인하고, 통과하면 res.locals.userId 에 사용자 id 를 넣는다.
export function createRequireAuth({ tokenProvider, userRepository }: Deps): RequestHandler {
  return async (req, res, next) => {
    const token = BEARER_HEADER_PATTERN.exec(req.headers.authorization ?? '')?.[1];
    if (!token) {
      throw new HttpError(401, 'AUTH_REQUIRED', '로그인이 필요합니다.');
    }

    const userId = await tokenProvider.verifyAccessToken(token);
    const user = await userRepository.findById(parseUserId(userId));
    // 탈퇴는 기존처럼 각 API 가 404 로 답한다. 정지는 남은 액세스 토큰도 바로 막는다.
    if (user?.suspendedAt) {
      throw new HttpError(403, 'ACCOUNT_SUSPENDED', '이용이 정지된 계정입니다.');
    }

    res.locals.userId = userId;
    next();
  };
}

// requireAuth 뒤의 핸들러에서 사용자 id 를 꺼낸다.
export function getAuthUserId(res: Response): string {
  const { userId } = res.locals;
  if (!userId) {
    throw new HttpError(401, 'AUTH_REQUIRED', '로그인이 필요합니다.');
  }
  return userId;
}
