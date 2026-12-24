import type { DbQuery } from '#providers';

type Deps = { db: DbQuery };

export class RoomMemberRepository {
  private readonly db: DbQuery;

  constructor({ db }: Deps) {
    this.db = db;
  }

  // 지금 이 방에 있는 멤버인지. 나간 멤버 · 지운 방 · 탈퇴한 사용자는 false.
  // 탈퇴해도 이미 받은 액세스 토큰은 만료될 때까지 통과하므로 여기서 함께 확인한다.
  async isActiveMember(roomId: number, userId: number): Promise<boolean> {
    const row = await this.db.orm.public.RoomMember.where({ roomId, userId })
      .where((member) => member.leftAt.isNull())
      .where((member) => member.room.some((room) => room.deletedAt.isNull()))
      .where((member) => member.user.some((user) => user.deletedAt.isNull()))
      .first();
    return row !== null;
  }
}
