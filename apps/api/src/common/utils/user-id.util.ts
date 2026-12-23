import { HttpError } from '#common/errors/http-error.util.ts';

const USER_ID_PATTERN = /^\d+$/;

// 사용자 id 는 DB 에서 bigint 다. 토큰 · 응답에는 숫자만 있는 문자열로 담고, 쓸 때 다시 bigint 로 바꾼다.
// 숫자가 아니면 BigInt() 가 SyntaxError 를 내서 500 이 되므로, 먼저 검사해서 401 로 돌려준다.
export function parseUserId(userId: string): bigint {
  if (!USER_ID_PATTERN.test(userId)) {
    throw new HttpError(401, 'UNAUTHORIZED', '로그인이 필요합니다.');
  }
  return BigInt(userId);
}
