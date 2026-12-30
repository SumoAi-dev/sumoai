import type { AuthUser } from '@sumo-ai/shared';
import type { User } from '#repositories';
import { EMAIL_PROVIDER } from './email-conflict.util.ts';

// DB 의 사용자를 앱에 보낼 모양으로 바꾼다. id 는 문자열로 보낸다 (앱 · 토큰에서 같은 모양으로 쓰려고).
// 닉네임은 탈퇴한 사용자만 비어 있다. 탈퇴한 사용자는 응답에 나가지 않지만, 혹시 몰라 빈 글자로 둔다.
export function toAuthUser(user: User): AuthUser {
  return {
    id: String(user.id),
    email: user.email,
    nickname: user.nickname ?? '',
    photoUrl: user.profileImageUrl,
    role: user.role,
    loginProvider: user.provider === EMAIL_PROVIDER ? 'email' : 'google',
  };
}
