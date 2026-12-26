import type { DbQuery } from '#providers';

// messages 테이블의 한 줄 + 보낸 사람
export type MessageRecord = {
  id: number;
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

type Deps = { db: DbQuery };

function toRecord(row: MessageRecord): MessageRecord {
  return {
    id: row.id,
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
}
