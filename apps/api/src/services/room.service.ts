import { HttpError } from '#common/errors/http-error.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type { RoomMemberRepository } from '#repositories';

// 테스트에서 가짜 저장소를 넣을 수 있게 쓰는 메서드만 받는다.
type Deps = {
  roomMemberRepository: Pick<RoomMemberRepository, 'isActiveMember'>;
};

// 방이 없는 것과 멤버가 아닌 것을 구분해 주지 않는다. 구분하면 남의 방이 있는지 알아낼 수 있다.
export function roomNotFound() {
  return new HttpError(404, 'ROOM_NOT_FOUND', '채팅방을 찾을 수 없습니다.');
}

export class RoomService {
  private readonly roomMemberRepository: Deps['roomMemberRepository'];

  constructor({ roomMemberRepository }: Deps) {
    this.roomMemberRepository = roomMemberRepository;
  }

  // 멤버가 아니면 에러를 던진다.
  async assertMember(userId: string, roomId: number): Promise<void> {
    const isMember = await this.roomMemberRepository.isActiveMember(roomId, parseUserId(userId));
    if (!isMember) {
      throw roomNotFound();
    }
  }
}
