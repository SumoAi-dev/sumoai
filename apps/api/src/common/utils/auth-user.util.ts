import type { AuthUser } from '@sumo-ai/shared';
import type { User } from '#repositories';

// DB 의 사용자를 앱에 보낼 모양으로 바꾼다. bigint 는 JSON 으로 보낼 수 없어서 id 를 문자열로 바꾼다.
export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id.toString(),
    email: user.email,
    nickname: user.nickname,
    photoUrl: user.profileImageUrl,
  };
}
