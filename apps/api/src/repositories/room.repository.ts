import type { DbQuery } from '#providers';

export type RoomWithMembers = {
  id: number;
  title: string;
  createdAt: Date;
  members: { id: number; nickname: string | null; profileImageUrl: string | null }[];
};

type Deps = { db: DbQuery };

export class RoomRepository {
  private readonly db: DbQuery;

  constructor({ db }: Deps) {
    this.db = db;
  }

  // 방과 지금 있는 멤버(먼저 들어온 순). 나간 멤버와 탈퇴한 사용자는 뺀다. 방이 없거나 지웠으면 null
  async findWithMembers(id: number): Promise<RoomWithMembers | null> {
    const row = await this.db.orm.public.Room.where({ id })
      .where((room) => room.deletedAt.isNull())
      .include('members', (members) =>
        members
          .where((member) => member.leftAt.isNull())
          .where((member) => member.user.some((user) => user.deletedAt.isNull()))
          .orderBy([(member) => member.joinedAt.asc(), (member) => member.id.asc()])
          .include('user'),
      )
      .first();
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      title: row.title,
      createdAt: row.createdAt,
      members: row.members.map(({ user }) => ({
        id: user.id,
        nickname: user.nickname,
        profileImageUrl: user.profileImageUrl,
      })),
    };
  }

  // 트랜잭션 안에서만 쓴다. 지우지 않은 방의 줄을 잠근다 (없거나 지웠으면 false).
  // 같은 방의 메시지가 동시에 와도 하나씩 저장되어, 메시지 id 순서와 저장이 끝난 순서가 같다.
  // 다른 방에는 영향이 없다.
  async lockActive(id: number): Promise<boolean> {
    const row = await this.db.orm.public.Room.where({ id })
      .where((room) => room.deletedAt.isNull())
      .forNoKeyUpdate()
      .first();
    return row !== null;
  }

  // 채팅방 목록의 정렬과 미리보기에 쓰는 마지막 메시지를 바꾼다.
  async updateLastMessage(id: number, message: { id: number; createdAt: Date }): Promise<void> {
    await this.db.orm.public.Room.where({ id }).update({
      lastMessageId: message.id,
      lastMessageAt: message.createdAt,
    });
  }

  // fromUserId 가 방장일 때만 toUserId 로 바꾼다. 방장이 아니면 아무 일도 하지 않는다.
  async transferOwner(id: number, fromUserId: number, toUserId: number): Promise<void> {
    await this.db.orm.public.Room.where({ id, ownerId: fromUserId }).updateAll({
      ownerId: toUserId,
    });
  }

  // 방을 지운 것으로 표시한다. 메시지는 남는다.
  async softDelete(id: number, now = new Date()): Promise<void> {
    await this.db.orm.public.Room.where({ id }).update({ deletedAt: now });
  }
}
