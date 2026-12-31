import type { VoteClosedPayload, VoteCloseReason, VoteDeletedPayload } from '@sumo-ai/shared';
import type {
  ClosedVoteRecord,
  CreateVoteInput,
  CreateVoteOptionInput,
  RoomMemberName,
  UpdateVoteInput,
  VoteOptionRecord,
  VoteRecord,
  VoteResponseRecord,
  VoteRoom,
} from '#repositories';
import type { MemoryUserRepository } from './memory-auth-repositories.util.ts';

// 테스트 전용: 진짜 VoteRepository 와 같은 메서드를 메모리로 흉내 낸다. CI 에는 DB 가 없어서 이걸 쓴다.

type MemoryRoom = VoteRoom & {
  deletedAt: Date | null;
  lastMessageId: number | null;
};

type MemoryMember = {
  id: number;
  roomId: number;
  userId: number;
  leftAt: Date | null;
};

type MemoryMessage = {
  id: number;
  roomId: number;
  // 시스템 메시지(투표 마감 결과)는 비운다
  senderId: number | null;
  type: string;
  content: string;
  clientMessageId: string | null;
  payload: VoteClosedPayload | VoteDeletedPayload | null;
  createdAt: Date;
};

type MemoryResponse = VoteResponseRecord & { voteId: number };

export class MemoryVoteRepository {
  private nextId = 1;
  readonly rooms = new Map<number, MemoryRoom>();
  readonly members: MemoryMember[] = [];
  readonly messages = new Map<number, MemoryMessage>();
  readonly votes = new Map<number, VoteRecord>();
  readonly options = new Map<number, VoteOptionRecord>();
  responses: MemoryResponse[] = [];

  constructor(private readonly userRepository: MemoryUserRepository) {}

  private takeId(): number {
    const id = this.nextId;
    this.nextId += 1;
    return id;
  }

  // --- 테스트 준비용 ---

  addRoom(title: string, memberIds: readonly number[]): VoteRoom {
    const room: MemoryRoom = { id: this.takeId(), title, deletedAt: null, lastMessageId: null };
    this.rooms.set(room.id, room);
    for (const userId of memberIds) {
      this.members.push({ id: this.takeId(), roomId: room.id, userId, leftAt: null });
    }
    return { id: room.id, title };
  }

  joinRoom(roomId: number, userId: number) {
    this.members.push({ id: this.takeId(), roomId, userId, leftAt: null });
  }

  leaveRoom(roomId: number, userId: number) {
    for (const member of this.members) {
      if (member.roomId === roomId && member.userId === userId) {
        member.leftAt = new Date();
      }
    }
  }

  // --- 방 ---

  async findRoom(roomId: number): Promise<VoteRoom | null> {
    const room = this.rooms.get(roomId);
    return room && room.deletedAt === null ? { id: room.id, title: room.title } : null;
  }

  async isActiveMember(roomId: number, userId: number): Promise<boolean> {
    return this.members.some(
      (member) => member.roomId === roomId && member.userId === userId && member.leftAt === null,
    );
  }

  async findActiveMembers(roomId: number): Promise<RoomMemberName[]> {
    return this.members
      .filter((member) => member.roomId === roomId && member.leftAt === null)
      .flatMap((member) => {
        const user = this.userRepository.users.get(member.userId);
        return user && user.deletedAt === null
          ? [{ userId: member.userId, nickname: user.nickname }]
          : [];
      });
  }

  // --- 투표 카드 메시지 ---

  async createCardMessage(input: {
    roomId: number;
    senderId: number;
    topic: string;
    clientMessageId: string;
  }) {
    const message: MemoryMessage = {
      id: this.takeId(),
      roomId: input.roomId,
      senderId: input.senderId,
      type: 'vote',
      content: input.topic,
      clientMessageId: input.clientMessageId,
      payload: null,
      createdAt: new Date(),
    };
    this.messages.set(message.id, message);
    return { id: message.id, createdAt: message.createdAt };
  }

  async findCardByClientMessageId(senderId: number, clientMessageId: string) {
    const message = [...this.messages.values()].find(
      (item) => item.senderId === senderId && item.clientMessageId === clientMessageId,
    );
    if (!message) {
      return null;
    }
    const vote = [...this.votes.values()].find((item) => item.messageId === message.id);
    return { roomId: message.roomId, voteId: vote?.id ?? null };
  }

  async createClosedMessage(input: { roomId: number; topic: string; payload: VoteClosedPayload }) {
    const message: MemoryMessage = {
      id: this.takeId(),
      roomId: input.roomId,
      senderId: null,
      type: 'vote_closed',
      content: input.topic,
      clientMessageId: null,
      payload: input.payload,
      createdAt: new Date(),
    };
    this.messages.set(message.id, message);
    return { id: message.id, createdAt: message.createdAt };
  }

  async findClosedResults(roomId: number): Promise<ClosedVoteRecord[]> {
    const results = [...this.messages.values()].flatMap((message) =>
      message.roomId === roomId &&
      message.type === 'vote_closed' &&
      message.payload !== null &&
      'winners' in message.payload
        ? [{ topic: message.content, payload: message.payload }]
        : [],
    );
    const closedAtOf = ({ payload }: ClosedVoteRecord) =>
      this.votes.get(payload.voteId)?.closedAt?.getTime() ?? 0;
    return results.toSorted((a, b) => closedAtOf(a) - closedAtOf(b));
  }

  async clearClosedMessage(roomId: number, voteId: number): Promise<void> {
    for (const message of this.messages.values()) {
      if (
        message.roomId === roomId &&
        message.type === 'vote_closed' &&
        message.payload?.voteId === voteId
      ) {
        message.payload = { voteId, isDeleted: true };
      }
    }
  }

  async updateCardMessageContent(messageId: number, topic: string): Promise<void> {
    const message = this.messages.get(messageId);
    if (message) {
      message.content = topic;
    }
  }

  async touchRoomLastMessage(roomId: number, message: { id: number; createdAt: Date }) {
    const room = this.rooms.get(roomId);
    if (room && (room.lastMessageId === null || room.lastMessageId < message.id)) {
      room.lastMessageId = message.id;
    }
  }

  // --- 투표 ---

  async findById(voteId: number): Promise<VoteRecord | null> {
    const vote = this.votes.get(voteId);
    return vote ? { ...vote } : null;
  }

  // 메모리에서는 잠글 것이 없다
  async lockById(voteId: number): Promise<VoteRecord | null> {
    return this.findById(voteId);
  }

  async lockForRead(voteId: number): Promise<VoteRecord | null> {
    return this.findById(voteId);
  }

  async create(input: CreateVoteInput): Promise<VoteRecord> {
    const vote: VoteRecord = {
      ...input,
      id: this.takeId(),
      status: 'open',
      closedAt: null,
      closeReason: null,
      createdAt: new Date(),
      deletedAt: null,
    };
    this.votes.set(vote.id, vote);
    return { ...vote };
  }

  async update(voteId: number, input: UpdateVoteInput): Promise<void> {
    const vote = this.votes.get(voteId);
    if (vote) {
      Object.assign(vote, input);
    }
  }

  async findExpiredOpenVoteIds(now: Date, limit: number): Promise<number[]> {
    return [...this.votes.values()]
      .filter(
        (vote) =>
          vote.status === 'open' &&
          vote.deletedAt === null &&
          vote.deadlineAt.getTime() <= now.getTime(),
      )
      .toSorted((a, b) => a.deadlineAt.getTime() - b.deadlineAt.getTime())
      .slice(0, limit)
      .map((vote) => vote.id);
  }

  async markClosed(voteId: number, closedAt: Date, closeReason: VoteCloseReason): Promise<void> {
    const vote = this.votes.get(voteId);
    if (vote) {
      vote.status = 'closed';
      vote.closedAt = closedAt;
      vote.closeReason = closeReason;
    }
  }

  async softDelete(voteId: number, now = new Date()): Promise<void> {
    const vote = this.votes.get(voteId);
    if (vote) {
      vote.deletedAt = now;
    }
  }

  // --- 선택지 ---

  async findOptions(voteId: number): Promise<VoteOptionRecord[]> {
    return [...this.options.values()]
      .filter((option) => option.voteId === voteId)
      .toSorted((a, b) => a.position - b.position)
      .map((option) => ({ ...option }));
  }

  async createOptions(voteId: number, options: readonly CreateVoteOptionInput[]): Promise<void> {
    for (const option of options) {
      const id = this.takeId();
      this.options.set(id, { ...option, id, voteId });
    }
  }

  async updateOption(optionId: number, input: CreateVoteOptionInput): Promise<void> {
    const option = this.options.get(optionId);
    if (option) {
      Object.assign(option, input);
    }
  }

  // 진짜 DB 처럼 선택지를 지우면 그 선택지의 표도 함께 지운다 (onDelete: Cascade)
  async deleteOptions(optionIds: readonly number[]): Promise<void> {
    for (const id of optionIds) {
      this.options.delete(id);
    }
    this.responses = this.responses.filter((response) => !optionIds.includes(response.optionId));
  }

  // --- 표 ---

  async findResponses(voteId: number): Promise<VoteResponseRecord[]> {
    return this.responses
      .filter((response) => response.voteId === voteId)
      .map(({ optionId, userId }) => ({ optionId, userId }));
  }

  async replaceUserResponses(
    voteId: number,
    userId: number,
    optionIds: readonly number[],
  ): Promise<void> {
    this.responses = [
      ...this.responses.filter(
        (response) => !(response.voteId === voteId && response.userId === userId),
      ),
      ...optionIds.map((optionId) => ({ voteId, optionId, userId })),
    ];
  }

  async deleteOpenResponsesByUser(userId: number): Promise<void> {
    const now = Date.now();
    this.responses = this.responses.filter((response) => {
      if (response.userId !== userId) {
        return true;
      }
      const vote = this.votes.get(response.voteId);
      const isOpen =
        vote !== undefined && vote.status === 'open' && vote.deadlineAt.getTime() > now;
      return !isOpen;
    });
  }

  async deleteResponsesOfWithdrawnUsers(voteId: number, closedAt: Date): Promise<void> {
    this.responses = this.responses.filter((response) => {
      const deletedAt = this.userRepository.users.get(response.userId)?.deletedAt ?? null;
      const isWithdrawn = deletedAt !== null && deletedAt.getTime() <= closedAt.getTime();
      return !(response.voteId === voteId && isWithdrawn);
    });
  }
}
