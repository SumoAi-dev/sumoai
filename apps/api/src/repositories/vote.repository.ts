import type { VoteClosedPayload, VoteCloseReason, VoteDeletedPayload } from '@sumo-ai/shared';
import type { DbQuery } from '#providers';

// votes 테이블의 한 줄. 서비스는 이 모양만 안다. DB 칸 이름이 바뀌면 아래 to... 함수만 고친다.
export type VoteRecord = {
  id: number;
  roomId: number;
  messageId: number;
  createdBy: number;
  source: 'manual' | 'ai';
  reason: string | null;
  // AI 질문(정할 것)에서 만든 투표면 그 항목 키
  itemKey: string | null;
  title: string;
  isMultiSelect: boolean;
  deadlineAt: Date;
  status: 'open' | 'closed';
  closedAt: Date | null;
  closeReason: VoteCloseReason | null;
  createdAt: Date;
  deletedAt: Date | null;
};

export type VoteOptionRecord = {
  id: number;
  voteId: number;
  label: string;
  description: string | null;
  position: number;
};

export type VoteResponseRecord = {
  optionId: number;
  userId: number;
};

export type VoteRoom = {
  id: number;
  title: string;
};

export type RoomMemberName = {
  userId: number;
  nickname: string | null;
};

export type CreateVoteInput = Pick<
  VoteRecord,
  | 'roomId'
  | 'messageId'
  | 'createdBy'
  | 'source'
  | 'reason'
  | 'itemKey'
  | 'title'
  | 'isMultiSelect'
  | 'deadlineAt'
>;

export type CreateVoteOptionInput = Pick<VoteOptionRecord, 'label' | 'description' | 'position'>;

export type UpdateVoteInput = Partial<Pick<VoteRecord, 'title' | 'isMultiSelect' | 'deadlineAt'>>;

// 마감된 투표 하나의 결과. topic 은 투표 주제다.
export type ClosedVoteRecord = { topic: string; payload: VoteClosedPayload };

type Deps = { db: DbQuery };

function toVote(row: VoteRecord): VoteRecord {
  return {
    id: row.id,
    roomId: row.roomId,
    messageId: row.messageId,
    createdBy: row.createdBy,
    source: row.source,
    reason: row.reason,
    itemKey: row.itemKey,
    title: row.title,
    isMultiSelect: row.isMultiSelect,
    deadlineAt: row.deadlineAt,
    status: row.status,
    closedAt: row.closedAt,
    closeReason: row.closeReason,
    createdAt: row.createdAt,
    deletedAt: row.deletedAt,
  };
}

function toOption(row: VoteOptionRecord): VoteOptionRecord {
  return {
    id: row.id,
    voteId: row.voteId,
    label: row.label,
    description: row.description,
    position: row.position,
  };
}

// 투표 · 선택지 · 표, 그리고 투표에 필요한 만큼의 방 · 투표 카드 메시지를 다룬다.
// 방 멤버 확인 · 카드 메시지는 채팅방 저장소가 생기면 그쪽으로 옮길 수 있다.
// messages.payload 는 어떤 모양이든 올 수 있는 JSON 이라 확인하고 꺼낸다
function getPayloadVoteId(payload: unknown): unknown {
  return typeof payload === 'object' && payload !== null && 'voteId' in payload
    ? payload.voteId
    : null;
}

// 삭제한 투표는 { voteId, isDeleted } 만 남아 있어서 여기서 걸러진다
function isVoteClosedPayload(payload: unknown): payload is VoteClosedPayload {
  return (
    typeof payload === 'object' && payload !== null && 'itemKey' in payload && 'winners' in payload
  );
}

export class VoteRepository {
  private readonly db: DbQuery;

  constructor({ db }: Deps) {
    this.db = db;
  }

  // --- 방 ---

  // 지우지 않은 방
  async findRoom(roomId: number): Promise<VoteRoom | null> {
    const row = await this.db.orm.public.Room.where({ id: roomId })
      .where((room) => room.deletedAt.isNull())
      .first();
    return row ? { id: row.id, title: row.title } : null;
  }

  // 지금 방에 있는 멤버인지 (나간 사람은 leftAt 이 있다)
  async isActiveMember(roomId: number, userId: number): Promise<boolean> {
    const row = await this.db.orm.public.RoomMember.where({ roomId, userId })
      .where((member) => member.leftAt.isNull())
      .first();
    return row !== null;
  }

  // 지금 방에 있는 멤버 (나갔거나 탈퇴한 사람은 뺀다). 들어온 순서대로.
  async findActiveMembers(roomId: number): Promise<RoomMemberName[]> {
    const members = await this.db.orm.public.RoomMember.where({ roomId })
      .where((member) => member.leftAt.isNull())
      .orderBy((member) => member.id.asc())
      .all();
    if (members.length === 0) {
      return [];
    }
    const users = await this.db.orm.public.User.where((user) =>
      user.id.in(members.map((member) => member.userId)),
    )
      .where((user) => user.deletedAt.isNull())
      .all();
    const nicknameById = new Map(users.map((user) => [user.id, user.nickname]));
    return members
      .filter((member) => nicknameById.has(member.userId))
      .map((member) => ({
        userId: member.userId,
        nickname: nicknameById.get(member.userId) ?? null,
      }));
  }

  // --- 투표 카드 메시지 ---

  // 채팅방에 보이는 투표 카드. 시드와 같이 content 에 투표 주제를 넣는다.
  async createCardMessage(input: {
    roomId: number;
    senderId: number;
    topic: string;
    clientMessageId: string;
  }): Promise<{ id: number; createdAt: Date }> {
    const row = await this.db.orm.public.Message.create({
      roomId: input.roomId,
      senderType: 'user',
      senderId: input.senderId,
      type: 'vote',
      content: input.topic,
      clientMessageId: input.clientMessageId,
    });
    return { id: row.id, createdAt: row.createdAt };
  }

  // 이 사용자가 같은 clientMessageId 로 이미 저장한 메시지와 그 투표. 투표 카드가 아니면 voteId 가 null 이다.
  async findCardByClientMessageId(
    senderId: number,
    clientMessageId: string,
  ): Promise<{ roomId: number; voteId: number | null } | null> {
    const row = await this.db.orm.public.Message.where({ senderId, clientMessageId })
      .include('vote')
      .first();
    return row ? { roomId: row.roomId, voteId: row.vote?.id ?? null } : null;
  }

  // 투표 마감 결과. 사람이 아닌 시스템이 보낸 메시지라 senderId 는 비운다 (ERD: messages.sender_id).
  async createClosedMessage(input: {
    roomId: number;
    topic: string;
    payload: VoteClosedPayload;
  }): Promise<{ id: number; createdAt: Date }> {
    const row = await this.db.orm.public.Message.create({
      roomId: input.roomId,
      senderType: 'system',
      type: 'vote_closed',
      content: input.topic,
      payload: input.payload,
    });
    return { id: row.id, createdAt: row.createdAt };
  }

  // 이 방에서 마감된 투표 결과. 먼저 마감된 것부터. 삭제한 투표는 뺀다.
  // 스케줄러가 늦게 돌면 먼저 끝난 투표의 메시지가 나중에 생기므로, 메시지 순서가 아니라 실제 마감 시각으로 정렬한다.
  async findClosedResults(roomId: number): Promise<ClosedVoteRecord[]> {
    const rows = await this.db.orm.public.Message.where({ roomId, type: 'vote_closed' })
      .orderBy((message) => message.id.asc())
      .all();
    const results = rows.flatMap((row) =>
      isVoteClosedPayload(row.payload) ? [{ topic: row.content ?? '', payload: row.payload }] : [],
    );
    if (results.length === 0) {
      return [];
    }
    const votes = await this.db.orm.public.Vote.where((vote) =>
      vote.id.in(results.map(({ payload }) => payload.voteId)),
    ).all();
    const closedAtById = new Map(votes.map((vote) => [vote.id, vote.closedAt?.getTime() ?? 0]));
    const closedAtOf = ({ payload }: ClosedVoteRecord) => closedAtById.get(payload.voteId) ?? 0;
    // 마감 시각이 같으면 메시지 순서를 지킨다
    return results.toSorted((a, b) => closedAtOf(a) - closedAtOf(b));
  }

  // 삭제한 투표의 결과 메시지에서 결과를 지운다. 방의 마지막 메시지 · 읽은 위치가 메시지 id 를 기억하므로 줄은 남긴다.
  async clearClosedMessage(roomId: number, voteId: number): Promise<void> {
    const messages = await this.db.orm.public.Message.where({ roomId, type: 'vote_closed' }).all();
    const payload: VoteDeletedPayload = { voteId, isDeleted: true };
    for (const message of messages) {
      if (getPayloadVoteId(message.payload) === voteId) {
        await this.db.orm.public.Message.where({ id: message.id }).update({ payload });
      }
    }
  }

  async updateCardMessageContent(messageId: number, topic: string): Promise<void> {
    await this.db.orm.public.Message.where({ id: messageId }).update({ content: topic });
  }

  // 방 목록 미리보기용 마지막 메시지. 더 새 메시지가 이미 들어가 있으면 덮어쓰지 않는다.
  async touchRoomLastMessage(roomId: number, message: { id: number; createdAt: Date }) {
    const values = { lastMessageId: message.id, lastMessageAt: message.createdAt };
    await this.db.orm.public.Room.where({ id: roomId })
      .where((room) => room.lastMessageId.isNull())
      .updateAll(values);
    await this.db.orm.public.Room.where({ id: roomId })
      .where((room) => room.lastMessageId.lt(message.id))
      .updateAll(values);
  }

  // --- 투표 ---

  async findById(voteId: number): Promise<VoteRecord | null> {
    const row = await this.db.orm.public.Vote.where({ id: voteId }).first();
    return row ? toVote(row) : null;
  }

  // 트랜잭션 안에서만 쓴다. 투표 줄을 잠가서 같은 투표의 투표하기 · 수정 · 삭제가 하나씩 처리된다.
  // 표(vote_responses)를 넣을 때의 외래키 확인은 막지 않도록 FOR NO KEY UPDATE 를 쓴다.
  async lockById(voteId: number): Promise<VoteRecord | null> {
    const row = await this.db.orm.public.Vote.where({ id: voteId }).forNoKeyUpdate().first();
    return row ? toVote(row) : null;
  }

  // 트랜잭션 안에서만 쓴다. 상세를 읽는 동안 투표하기 · 수정 · 삭제 · 마감이 끼어들지 못하게 한다.
  // 읽는 사람끼리는 서로 막지 않는다 (FOR SHARE).
  async lockForRead(voteId: number): Promise<VoteRecord | null> {
    const row = await this.db.orm.public.Vote.where({ id: voteId }).forShare().first();
    return row ? toVote(row) : null;
  }

  async create(input: CreateVoteInput): Promise<VoteRecord> {
    const row = await this.db.orm.public.Vote.create(input);
    return toVote(row);
  }

  async update(voteId: number, input: UpdateVoteInput): Promise<void> {
    await this.db.orm.public.Vote.where({ id: voteId }).update(input);
  }

  // 마감 시각이 지났는데 아직 open 으로 저장된 투표 (지운 투표는 뺀다). 먼저 마감된 것부터 limit 개.
  async findExpiredOpenVoteIds(now: Date, limit: number): Promise<number[]> {
    const rows = await this.db.orm.public.Vote.where({ status: 'open' })
      .where((vote) => vote.deadlineAt.lte(now))
      .where((vote) => vote.deletedAt.isNull())
      .orderBy((vote) => vote.deadlineAt.asc())
      .limit(limit)
      .all();
    return rows.map((row) => row.id);
  }

  async markClosed(voteId: number, closedAt: Date, closeReason: VoteCloseReason): Promise<void> {
    await this.db.orm.public.Vote.where({ id: voteId }).update({
      status: 'closed',
      closedAt,
      closeReason,
    });
  }

  // 지우지 않고 deletedAt 만 찍는다. 채팅의 투표 카드는 "삭제된 투표예요"로 보인다.
  async softDelete(voteId: number, now = new Date()): Promise<void> {
    await this.db.orm.public.Vote.where({ id: voteId }).update({ deletedAt: now });
  }

  // --- 선택지 ---

  // 보이는 순서(position)대로
  async findOptions(voteId: number): Promise<VoteOptionRecord[]> {
    const rows = await this.db.orm.public.VoteOption.where({ voteId })
      .orderBy((option) => option.position.asc())
      .all();
    return rows.map(toOption);
  }

  async createOptions(voteId: number, options: readonly CreateVoteOptionInput[]): Promise<void> {
    if (options.length === 0) {
      return;
    }
    await this.db.orm.public.VoteOption.createAll(options.map((option) => ({ ...option, voteId })));
  }

  async updateOption(optionId: number, input: CreateVoteOptionInput): Promise<void> {
    await this.db.orm.public.VoteOption.where({ id: optionId }).update(input);
  }

  async deleteOptions(optionIds: readonly number[]): Promise<void> {
    if (optionIds.length === 0) {
      return;
    }
    await this.db.orm.public.VoteOption.where((option) => option.id.in(optionIds)).deleteAll();
  }

  // --- 표 ---

  async findResponses(voteId: number): Promise<VoteResponseRecord[]> {
    const rows = await this.db.orm.public.VoteResponse.where({ voteId }).all();
    return rows.map((row) => ({ optionId: row.optionId, userId: row.userId }));
  }

  // 내 표를 optionIds 로 덮어쓴다. 같은 요청을 두 번 보내도 결과가 같다.
  async replaceUserResponses(
    voteId: number,
    userId: number,
    optionIds: readonly number[],
  ): Promise<void> {
    await this.db.orm.public.VoteResponse.where({ voteId, userId }).deleteAll();
    if (optionIds.length === 0) {
      return;
    }
    await this.db.orm.public.VoteResponse.createAll(
      optionIds.map((optionId) => ({ voteId, optionId, userId })),
    );
  }

  // 탈퇴: 아직 집계 중인(마감 전) 투표의 내 표만 지운다. 마감된 투표의 표는 결과가 바뀌지 않게 남긴다.
  // 트랜잭션 안에서만 쓴다. 마감 처리와 같은 투표 줄을 잠가서, 결과 메시지에 센 표를 나중에 지우는 일이 없게 한다.
  async deleteOpenResponsesByUser(userId: number): Promise<void> {
    const responses = await this.db.orm.public.VoteResponse.where({ userId }).all();
    const voteIds = [...new Set(responses.map((response) => response.voteId))];
    if (voteIds.length === 0) {
      return;
    }
    // 여러 줄을 잠글 때는 id 순으로 잠가서, 동시에 탈퇴하는 두 사람이 서로를 기다리지 않게 한다.
    const lockedVotes = await this.db.orm.public.Vote.where((vote) => vote.id.in(voteIds))
      .where({ status: 'open' })
      .orderBy((vote) => vote.id.asc())
      .forNoKeyUpdate()
      .all();
    // 잠금을 기다리는 동안 마감 시각이 지났을 수 있으니, 잠근 뒤의 시각으로 본다.
    const now = Date.now();
    const openVotes = lockedVotes.filter((vote) => vote.deadlineAt.getTime() > now);
    if (openVotes.length === 0) {
      return;
    }
    await this.db.orm.public.VoteResponse.where({ userId })
      .where((response) => response.voteId.in(openVotes.map((vote) => vote.id)))
      .deleteAll();
  }

  // 마감할 때의 안전망: 마감 전에 탈퇴한 사람의 표가 남아 있으면 지운다.
  // 보통은 탈퇴할 때 이미 지워져 있다. 마감 뒤에 탈퇴한 사람의 표는 남긴다.
  async deleteResponsesOfWithdrawnUsers(voteId: number, closedAt: Date): Promise<void> {
    const responses = await this.findResponses(voteId);
    const voterIds = [...new Set(responses.map((response) => response.userId))];
    if (voterIds.length === 0) {
      return;
    }
    const withdrawnUsers = await this.db.orm.public.User.where((user) => user.id.in(voterIds))
      .where((user) => user.deletedAt.lte(closedAt))
      .all();
    if (withdrawnUsers.length === 0) {
      return;
    }
    await this.db.orm.public.VoteResponse.where({ voteId })
      .where((response) => response.userId.in(withdrawnUsers.map((user) => user.id)))
      .deleteAll();
  }
}
