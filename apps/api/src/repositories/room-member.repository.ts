import { or } from '@prisma/orm-postgres/orm-client';
import type { DbQuery } from '#providers';

// 사용자가 들어가 있는 방과, 그 방에서 어디까지 읽었는지
export type JoinedRoom = {
  id: number;
  title: string;
  lastMessageId: number | null;
  createdAt: Date;
  // 한 번도 읽지 않았으면 null
  lastReadMessageId: number | null;
};

type Deps = { db: DbQuery };

export class RoomMemberRepository {
  private readonly db: DbQuery;

  constructor({ db }: Deps) {
    this.db = db;
  }

  // 지금 이 방에서 활동할 수 있는 멤버인지. 나간 멤버 · 지운 방 · 탈퇴하거나 정지된 사용자는 false.
  // 탈퇴 · 정지돼도 이미 받은 액세스 토큰은 만료될 때까지 통과하므로 여기서 함께 확인한다.
  async isActiveMember(roomId: number, userId: number): Promise<boolean> {
    const row = await this.db.orm.public.RoomMember.where({ roomId, userId })
      .where((member) => member.leftAt.isNull())
      .where((member) => member.room.some((room) => room.deletedAt.isNull()))
      .where((member) => member.user.some((user) => user.deletedAt.isNull()))
      .where((member) => member.user.some((user) => user.suspendedAt.isNull()))
      .first();
    return row !== null;
  }

  // 이 사용자가 지금 들어가 있는 방의 id. 여러 방을 잠글 때 순서가 늘 같도록 id 순으로 준다.
  async findActiveRoomIds(userId: number): Promise<number[]> {
    const rows = await this.db.orm.public.RoomMember.where({ userId })
      .where((member) => member.leftAt.isNull())
      .where((member) => member.room.some((room) => room.deletedAt.isNull()))
      .orderBy((member) => member.roomId.asc())
      .all();
    return rows.map((row) => row.roomId);
  }

  // 방에서 나간 것으로 표시한다. 다시 들어올 수 있고 기록도 남도록 줄은 지우지 않는다.
  async leave(roomId: number, userId: number, now = new Date()): Promise<void> {
    await this.db.orm.public.RoomMember.where({ roomId, userId })
      .where((member) => member.leftAt.isNull())
      .updateAll({ leftAt: now });
  }

  // 방에 남아 있는 멤버 중 가장 먼저 들어온 사용자. 아무도 없으면 null. 탈퇴한 사용자는 뺀다.
  async findOldestActiveUserId(roomId: number): Promise<number | null> {
    const row = await this.db.orm.public.RoomMember.where({ roomId })
      .where((member) => member.leftAt.isNull())
      .where((member) => member.user.some((user) => user.deletedAt.isNull()))
      .orderBy([(member) => member.joinedAt.asc(), (member) => member.id.asc()])
      .first();
    return row?.userId ?? null;
  }

  // 사용자가 지금 들어가 있는 방. 정지는 이 API 를 부르기 전에 requireAuth 가 막는다.
  async findJoinedRooms(userId: number): Promise<JoinedRoom[]> {
    const rows = await this.db.orm.public.RoomMember.where({ userId })
      .where((member) => member.leftAt.isNull())
      .where((member) => member.room.some((room) => room.deletedAt.isNull()))
      .where((member) => member.user.some((user) => user.deletedAt.isNull()))
      .include('room')
      .all();
    return rows.map(({ room, lastReadMessageId }) => ({
      id: room.id,
      title: room.title,
      lastMessageId: room.lastMessageId,
      createdAt: room.createdAt,
      lastReadMessageId,
    }));
  }

  // 초대받은 후, 멤버 저장
  // 멤버에 없으면 있게 하고, leftAt이 채워져 있으면 upsert 하는 방식
  // 이미 방에 있는 사람인지 아닌지도 검사하는 기능이 필요함.
  async join(roomId: number, userId: number, lastReadMessageId: number | null): Promise<void> {
    const now = new Date();
    await this.db.orm.public.RoomMember.upsert({
      create: { roomId, userId, lastReadMessageId, joinedAt: now },
      update: { lastReadMessageId, joinedAt: now, leftAt: null },
      conflictOn: { roomId, userId },
    });
  }

  // messageId 까지 읽었다고 저장한다. 이미 더 뒤까지 읽었으면 그대로 둔다.
  // 여러 기기에서 보낸 요청이 순서가 바뀌어 도착해도 읽은 곳이 뒤로 가지 않는다.
  // 저장했으면 true. 이미 더 뒤까지 읽었거나 방에 없으면 false.
  async markRead(roomId: number, userId: number, messageId: number): Promise<boolean> {
    const count = await this.db.orm.public.RoomMember.where({ roomId, userId })
      .where((member) => member.leftAt.isNull())
      .where((member) =>
        or(member.lastReadMessageId.isNull(), member.lastReadMessageId.lt(messageId)),
      )
      .updateAndCount({ lastReadMessageId: messageId });
    return count > 0;
  }
}
