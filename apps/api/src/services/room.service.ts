import type { RoomDetailResponse, RoomListResponse } from '@sumo-ai/shared';
import { HttpError } from '#common/errors/http-error.util.ts';
import { toChatMessage } from '#common/utils/chat-message.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type {
  MessageRepository,
  RoomMemberRepository,
  RoomRepository,
  TransactionRunner,
} from '#repositories';

// 트랜잭션 안에서 쓰는 저장소 메서드
type RoomTransactionRepositories = {
  roomRepository: Pick<RoomRepository, 'lockActive' | 'transferOwner' | 'softDelete'>;
  roomMemberRepository: Pick<
    RoomMemberRepository,
    'isActiveMember' | 'leave' | 'findOldestActiveUserId'
  >;
};

// 테스트에서 가짜 저장소를 넣을 수 있게 쓰는 메서드만 받는다.
type Deps = {
  roomRepository: Pick<RoomRepository, 'findWithMembers'>;
  roomMemberRepository: Pick<
    RoomMemberRepository,
    'isActiveMember' | 'findJoinedRooms' | 'markRead'
  >;
  messageRepository: Pick<MessageRepository, 'findByIds' | 'countUnread'>;
  transactionRepository: TransactionRunner<RoomTransactionRepositories>;
};

// 방이 없는 것과 멤버가 아닌 것을 구분해 주지 않는다. 구분하면 남의 방이 있는지 알아낼 수 있다.
export function roomNotFound() {
  return new HttpError(404, 'ROOM_NOT_FOUND', '채팅방을 찾을 수 없습니다.');
}

export class RoomService {
  private readonly roomRepository: Deps['roomRepository'];
  private readonly roomMemberRepository: Deps['roomMemberRepository'];
  private readonly messageRepository: Deps['messageRepository'];
  private readonly transactionRepository: Deps['transactionRepository'];

  constructor({
    roomRepository,
    roomMemberRepository,
    messageRepository,
    transactionRepository,
  }: Deps) {
    this.roomRepository = roomRepository;
    this.roomMemberRepository = roomMemberRepository;
    this.messageRepository = messageRepository;
    this.transactionRepository = transactionRepository;
  }

  // 멤버가 아니면 에러를 던진다.
  async assertMember(userId: string, roomId: number): Promise<void> {
    const isMember = await this.roomMemberRepository.isActiveMember(roomId, parseUserId(userId));
    if (!isMember) {
      throw roomNotFound();
    }
  }

  // 내가 들어가 있는 방 목록. 최근에 대화한 방이 앞이고, 메시지가 없는 방은 만든 시각으로 순서를 정한다.
  async list(userId: string): Promise<RoomListResponse> {
    const id = parseUserId(userId);
    const joinedRooms = await this.roomMemberRepository.findJoinedRooms(id);
    const lastMessageIds = joinedRooms.flatMap(({ lastMessageId }) => lastMessageId ?? []);
    const [lastMessages, unreadCounts] = await Promise.all([
      this.messageRepository.findByIds(lastMessageIds),
      this.messageRepository.countUnread(
        id,
        joinedRooms.map((room) => ({
          roomId: room.id,
          lastReadMessageId: room.lastReadMessageId,
        })),
      ),
    ]);
    const lastMessageById = new Map(lastMessages.map((message) => [message.id, message]));

    const rooms = joinedRooms
      .map((room) => {
        const lastMessage = lastMessageById.get(room.lastMessageId ?? 0) ?? null;
        return { room, lastMessage, activeAt: lastMessage?.createdAt ?? room.createdAt };
      })
      .toSorted((a, b) => b.activeAt.getTime() - a.activeAt.getTime())
      .map(({ room, lastMessage }) => ({
        id: room.id.toString(),
        title: room.title,
        lastMessage: lastMessage && toChatMessage(lastMessage),
        unreadCount: unreadCounts.get(room.id) ?? 0,
        createdAt: room.createdAt.toISOString(),
      }));
    return { rooms };
  }

  // 방 정보와 멤버. 멤버만 볼 수 있다.
  async get(userId: string, roomId: number): Promise<RoomDetailResponse> {
    await this.assertMember(userId, roomId);
    const room = await this.roomRepository.findWithMembers(roomId);
    if (!room) {
      throw roomNotFound();
    }
    return {
      id: room.id.toString(),
      title: room.title,
      createdAt: room.createdAt.toISOString(),
      members: room.members.map((member) => ({
        id: member.id.toString(),
        nickname: member.nickname,
        photoUrl: member.profileImageUrl,
      })),
    };
  }

  // messageId 까지 읽었다고 저장한다. 다른 방의 메시지 id 는 받지 않는다.
  // 받아 주면 그 뒤에 올 메시지까지 읽은 것이 되어 안 읽은 개수가 틀어진다.
  async markRead(userId: string, roomId: number, messageId: number): Promise<void> {
    await this.assertMember(userId, roomId);
    const [message] = await this.messageRepository.findByIds([messageId]);
    if (message?.roomId !== roomId) {
      throw new HttpError(404, 'MESSAGE_NOT_FOUND', '메시지를 찾을 수 없습니다.');
    }
    await this.roomMemberRepository.markRead(roomId, parseUserId(userId), messageId);
  }

  // 방에서 나간다. 방장이 나가면 가장 먼저 들어온 멤버가 방장이 되고, 마지막 사람이 나가면 방을 지운다.
  // 메시지를 보낼 때처럼 방을 잠가서, 여러 명이 동시에 나가도 하나씩 처리한다.
  // 그래야 이미 나간 사람이 방장이 되는 일이 없다.
  async leave(userId: string, roomId: number): Promise<void> {
    const id = parseUserId(userId);
    await this.transactionRepository.run(async ({ roomRepository, roomMemberRepository }) => {
      const isLocked = await roomRepository.lockActive(roomId);
      if (!isLocked || !(await roomMemberRepository.isActiveMember(roomId, id))) {
        throw roomNotFound();
      }

      await roomMemberRepository.leave(roomId, id);
      const nextOwnerId = await roomMemberRepository.findOldestActiveUserId(roomId);
      if (nextOwnerId === null) {
        await roomRepository.softDelete(roomId);
      } else {
        await roomRepository.transferOwner(roomId, id, nextOwnerId);
      }
    });
  }
}
