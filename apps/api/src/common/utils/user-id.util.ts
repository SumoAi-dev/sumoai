import { HttpError } from '#common/errors/http-error.util.ts';

const USER_ID_PATTERN = /^\d+$/;

// 사용자 id 는 DB 에서 BigInt(as: number) 라 코드에서는 number 다.
// 토큰(sub) · 응답에는 문자열로 담고, 쓸 때 다시 number 로 바꾼다. 숫자가 아니면 401 로 돌려준다.
export function parseUserId(userId: string): number {
  const id = Number(userId);
  if (!USER_ID_PATTERN.test(userId) || !Number.isSafeInteger(id)) {
    throw new HttpError(401, 'AUTH_REQUIRED', '로그인이 필요합니다.');
  }
  return id;
}
