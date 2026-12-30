import { HttpError } from '#common/errors/http-error.util.ts';
import type { User } from '#repositories';

// 이메일로 가입한 계정의 provider 값
export const EMAIL_PROVIDER = 'email';

// 이미 다른 계정이 쓰는 이메일로 가입하려 할 때의 409. 앱은 code 로 어떤 방법으로 로그인할지 안내한다.
export function emailConflict(owner: User, attemptedBy: 'google' | 'email'): HttpError {
  if (attemptedBy === 'google' && owner.provider === EMAIL_PROVIDER) {
    return new HttpError(409, 'EMAIL_USED_BY_PASSWORD', '이메일로 가입된 계정입니다.');
  }
  if (attemptedBy === 'email' && owner.provider !== EMAIL_PROVIDER) {
    return new HttpError(409, 'EMAIL_USED_BY_GOOGLE', 'Google로 가입된 이메일입니다.');
  }
  return new HttpError(409, 'EMAIL_TAKEN', '이미 가입된 이메일입니다.');
}
