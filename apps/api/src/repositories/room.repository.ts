import type { DbQuery } from '#providers';

export type RoomWithMembers = {
  id: number;
  title: string;
  createdAt: Date;
  members: { id: number; nickname: string | null; profileImageUrl: string | null }[];
};

export type Invite = {
  inviteCode: string;
  inviteExpiresAt: Date;
};

// 초대 코드로 찾은 방
export type InvitedRoom = {
  id: number;
  title: string;
  inviteExpiresAt: Date;
  lastMessageId: number | null;
  memberCount: number;
};

export type CreateRoomInput = {
  title: string;
  ownerId: number;
  inviteCode: string;
  inviteExpiresAt: Date;
};
export type CreatedRoom = {
  id: number;
  title: string;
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

  // 방의 초대 코드와 만료 시각. 방이 없거나 지웠으면 null
  async findInvite(id: number): Promise<Invite | null> {
    const row = await this.db.orm.public.Room.where({ id })
      .where((room) => room.deletedAt.isNull())
      .first();
    if (!row) {
      return null;
    }
    return {
      inviteCode: row.inviteCode,
      inviteExpiresAt: row.inviteExpiresAt,
    };
  }

  // 초대 코드로 찾은 방과 지금 있는 멤버 수. 나간 멤버와 탈퇴한 사용자는 세지 않는다.
  // 만료된 코드여도 찾는다. 없는 코드이거나 방을 지웠으면 null
  async findByInviteCode(inviteCode: string): Promise<InvitedRoom | null> {
    const row = await this.db.orm.public.Room.where({ inviteCode })
      .where((room) => room.deletedAt.isNull())
      .include('members', (members) =>
        members
          .where((member) => member.leftAt.isNull())
          .where((member) => member.user.some((user) => user.deletedAt.isNull())),
      )
      .first();
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      title: row.title,
      inviteExpiresAt: row.inviteExpiresAt,
      lastMessageId: row.lastMessageId,
      memberCount: row.members.length,
    };
  }

  // 방 저장 함수 : 방 저장 당시 트랜잭션이 필요하기 때문에, 해당 방식 염두
  async create(input: CreateRoomInput): Promise<CreatedRoom> {
    const row = await this.db.orm.public.Room.create(input);

    return {
      id: row.id,
      title: row.title,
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

  // 초대 코드를 새것으로 바꾼다. 예전 코드로는 더 들어올 수 없다.
  async updateInvite(id: number, inviteCode: string, inviteExpiresAt: Date): Promise<void> {
    await this.db.orm.public.Room.where({ id }).update({
      inviteCode,
      inviteExpiresAt,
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
