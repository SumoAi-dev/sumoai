import { and, or } from '@prisma/orm-postgres/orm-client';
import type { DbQuery } from '#providers';

// messages 테이블의 한 줄 + 보낸 사람
export type MessageRecord = {
  id: number;
  clientMessageId: string | null;
  roomId: number;
  senderType: 'user' | 'ai' | 'system';
  sender: { id: number; nickname: string | null; profileImageUrl: string | null } | null;
  type: string;
  content: string | null;
  createdAt: Date;
};

export type CreateTextMessageInput = {
  roomId: number;
  senderId: number;
  content: string;
  clientMessageId: string;
};

export type FindMessagesInput = {
  roomId: number;
  // 이 id 보다 오래된 메시지만 찾는다. 없으면 가장 최근 것부터
  beforeId?: number;
  limit: number;
};

// 방마다 어디까지 읽었는지. 한 번도 읽지 않았으면 lastReadMessageId 가 null
export type ReadPosition = { roomId: number; lastReadMessageId: number | null };

type Deps = { db: DbQuery };

function toRecord(row: MessageRecord): MessageRecord {
  return {
    id: row.id,
    clientMessageId: row.clientMessageId,
    roomId: row.roomId,
    senderType: row.senderType,
    sender: row.sender && {
      id: row.sender.id,
      nickname: row.sender.nickname,
      profileImageUrl: row.sender.profileImageUrl,
    },
    type: row.type,
    content: row.content,
    createdAt: row.createdAt,
  };
}

export class MessageRepository {
  private readonly db: DbQuery;

  constructor({ db }: Deps) {
    this.db = db;
  }

  // 방의 메시지를 최신순으로 limit 개까지 찾는다. (room_id, id) 인덱스를 쓴다.
  async findByRoomId({ roomId, beforeId, limit }: FindMessagesInput): Promise<MessageRecord[]> {
    const inRoom = this.db.orm.public.Message.where({ roomId });
    const messages =
      beforeId === undefined ? inRoom : inRoom.where((message) => message.id.lt(beforeId));
    const rows = await messages
      .include('sender')
      .orderBy((message) => message.id.desc())
      .limit(limit)
      .all();
    return rows.map(toRecord);
  }

  // 방에서 이 메시지 바로 뒤에 온 메시지를 오래된 것부터 limit 개까지 찾는다.
  async findAfter(roomId: number, afterId: number, limit: number): Promise<MessageRecord[]> {
    const rows = await this.db.orm.public.Message.where({ roomId })
      .where((message) => message.id.gt(afterId))
      .include('sender')
      .orderBy((message) => message.id.asc())
      .limit(limit)
      .all();
    return rows.map(toRecord);
  }

  // 이 사용자가 같은 clientMessageId 로 이미 저장한 메시지
  async findByClientMessageId(
    senderId: number,
    clientMessageId: string,
  ): Promise<MessageRecord | null> {
    const row = await this.db.orm.public.Message.where({ senderId, clientMessageId })
      .include('sender')
      .first();
    return row ? toRecord(row) : null;
  }

  // 사용자가 보낸 글 메시지를 저장한다.
  async createText(input: CreateTextMessageInput): Promise<MessageRecord> {
    const row = await this.db.orm.public.Message.include('sender').create({
      ...input,
      senderType: 'user',
      type: 'text',
    });
    return toRecord(row);
  }

  async findByIds(ids: readonly number[]): Promise<MessageRecord[]> {
    if (ids.length === 0) {
      return [];
    }
    const rows = await this.db.orm.public.Message.where((message) => message.id.in([...ids]))
      .include('sender')
      .all();
    return rows.map(toRecord);
  }

  // 방마다 읽은 곳 뒤에 온 메시지를 센다 (방 id → 개수). 내가 보낸 것은 세지 않는다.
  // 방 수만큼 쿼리를 보내지 않고 한 번에 센다. 안 읽은 메시지가 없는 방은 결과에 없다.
  async countUnread(
    userId: number,
    positions: readonly ReadPosition[],
  ): Promise<Map<number, number>> {
    if (positions.length === 0) {
      return new Map();
    }
    const rows = await this.db.orm.public.Message.where((message) =>
      or(
        ...positions.map(({ roomId, lastReadMessageId }) =>
          and(message.roomId.eq(roomId), message.id.gt(lastReadMessageId ?? 0)),
        ),
      ),
    )
      // ai · system 메시지는 senderId 가 비어 있어서 따로 적어야 함께 센다
      .where((message) => or(message.senderId.isNull(), message.senderId.neq(userId)))
      .groupBy('roomId')
      .aggregate((aggregate) => ({ count: aggregate.count() }));
    return new Map(rows.map((row) => [row.roomId, row.count]));
  }
}
