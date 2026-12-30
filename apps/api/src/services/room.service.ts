import type {
  CreateRoomResponse,
  InvitePreviewResponse,
  JoinRoomResponse,
  RoomDetailResponse,
  RoomInviteResponse,
  RoomListResponse,
} from '@sumo-ai/shared';
import { HttpError } from '#common/errors/http-error.util.ts';
import { toChatMessage } from '#common/utils/chat-message.util.ts';
import { makeInviteCode } from '#common/utils/invite-code.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type {
  MessageRepository,
  RoomMemberRepository,
  RoomRepository,
  TransactionRunner,
  UserRepository,
} from '#repositories';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// 트랜잭션 안에서 쓰는 저장소 메서드
type RoomTransactionRepositories = {
  userRepository: Pick<UserRepository, 'lockActive'>;
  roomRepository: Pick<
    RoomRepository,
    | 'create'
    | 'lockActive'
    | 'transferOwner'
    | 'softDelete'
    | 'findInvite'
    | 'findByInviteCode'
    | 'updateInvite'
  >;
  roomMemberRepository: Pick<
    RoomMemberRepository,
    'isActiveMember' | 'leave' | 'join' | 'findOldestActiveUserId'
  >;
};

// leaveLockedRoom 이 쓰는 저장소 메서드
export type LeaveRoomRepositories = {
  roomRepository: Pick<RoomRepository, 'transferOwner' | 'softDelete'>;
  roomMemberRepository: Pick<RoomMemberRepository, 'leave' | 'findOldestActiveUserId'>;
};

// 테스트에서 가짜 저장소를 넣을 수 있게 쓰는 메서드만 받는다.
type Deps = {
  roomRepository: Pick<RoomRepository, 'findWithMembers' | 'findByInviteCode'>;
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

function inviteNotFound() {
  return new HttpError(404, 'INVITE_NOT_FOUND', '초대 링크를 찾을 수 없습니다.');
}

function inviteExpired() {
  return new HttpError(410, 'INVITE_EXPIRED', '만료된 초대 링크입니다.');
}

// 방을 잠근 트랜잭션 안에서만 쓴다. 방 나가기와 회원 탈퇴가 같이 쓴다.
// 방장이 나가면 가장 먼저 들어온 멤버가 방장이 되고, 마지막 사람이 나가면 방을 지운다.
export async function leaveLockedRoom(
  { roomRepository, roomMemberRepository }: LeaveRoomRepositories,
  roomId: number,
  userId: number,
): Promise<void> {
  await roomMemberRepository.leave(roomId, userId);
  const nextOwnerId = await roomMemberRepository.findOldestActiveUserId(roomId);
  if (nextOwnerId === null) {
    await roomRepository.softDelete(roomId);
  } else {
    await roomRepository.transferOwner(roomId, userId, nextOwnerId);
  }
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

  // 초대 코드를 돌려준다. 만료됐으면 새 코드로 바꾼다. 멤버만 받을 수 있다.
  // 방을 잠가서, 여러 명이 동시에 눌러도 같은 코드를 받는다.
  async getInvite(userId: string, roomId: number): Promise<RoomInviteResponse> {
    const id = parseUserId(userId);

    return this.transactionRepository.run(async ({ roomRepository, roomMemberRepository }) => {
      const isLocked = await roomRepository.lockActive(roomId);
      const isRoomMember = await roomMemberRepository.isActiveMember(roomId, id);
      if (!isLocked || !isRoomMember) {
        throw roomNotFound();
      }

      const invite = await roomRepository.findInvite(roomId);
      if (!invite) {
        throw roomNotFound();
      }

      if (invite.inviteExpiresAt > new Date()) {
        return {
          inviteCode: invite.inviteCode,
          inviteExpiresAt: invite.inviteExpiresAt.toISOString(),
        };
      }
      const newInviteCode = makeInviteCode();
      const newInviteExpiresAt = new Date(Date.now() + INVITE_TTL_MS);
      await roomRepository.updateInvite(roomId, newInviteCode, newInviteExpiresAt);

      return {
        inviteCode: newInviteCode,
        inviteExpiresAt: newInviteExpiresAt.toISOString(),
      };
    });
  }

  // 초대받은 방의 제목과 인원. 로그인하지 않은 사람도 볼 수 있다.
  async getInvitePreview(inviteCode: string): Promise<InvitePreviewResponse> {
    const room = await this.roomRepository.findByInviteCode(inviteCode);
    if (!room) {
      throw inviteNotFound();
    }
    if (room.inviteExpiresAt <= new Date()) {
      throw inviteExpired();
    }
    return { title: room.title, memberCount: room.memberCount };
  }

  // 초대 코드로 방에 들어간다. 이미 멤버면 아무것도 바꾸지 않고 방 id 만 돌려준다.
  // 회원 탈퇴와 같은 순서(사용자 → 방)로 잠근다. 순서가 다르면 서로 기다리다 둘 중 하나가 실패할 수 있다.
  async join(userId: string, inviteCode: string): Promise<JoinRoomResponse> {
    const id = parseUserId(userId);

    return this.transactionRepository.run(
      async ({ userRepository, roomRepository, roomMemberRepository }) => {
        // 탈퇴해도 이미 받은 액세스 토큰은 만료될 때까지 통과하므로 여기서 확인한다.
        const user = await userRepository.lockActive(id);
        if (!user) {
          throw new HttpError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
        }

        const found = await roomRepository.findByInviteCode(inviteCode);
        if (!found || !(await roomRepository.lockActive(found.id))) {
          throw inviteNotFound();
        }
        // 잠그기를 기다리는 동안 코드나 마지막 메시지가 바뀌었을 수 있어서 다시 읽는다.
        const room = await roomRepository.findByInviteCode(inviteCode);
        if (!room) {
          throw inviteNotFound();
        }

        // 이미 멤버인데 join 하면 들어온 시각과 읽은 곳이 바뀐다.
        const isRoomMember = await roomMemberRepository.isActiveMember(room.id, id);
        if (!isRoomMember) {
          if (room.inviteExpiresAt <= new Date()) {
            throw inviteExpired();
          }
          // 들어오기 전의 대화는 읽은 것으로 쳐서 안 읽은 개수가 0 부터 시작한다.
          await roomMemberRepository.join(room.id, id, room.lastMessageId);
        }
        return { roomId: room.id.toString() };
      },
    );
  }

  // 방을 만들고 만든 사람을 방장이자 첫 멤버로 넣는다. 하나라도 실패하면 모두 되돌린다.
  async create(userId: string, title: string): Promise<CreateRoomResponse> {
    const parsedUserId = parseUserId(userId);
    const inviteCode = makeInviteCode();
    const inviteExpiresAt = new Date(Date.now() + INVITE_TTL_MS);

    const room = await this.transactionRepository.run(
      async ({ userRepository, roomRepository, roomMemberRepository }) => {
        const user = await userRepository.lockActive(parsedUserId);
        if (!user) {
          throw new HttpError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
        }

        const created = await roomRepository.create({
          title,
          ownerId: parsedUserId,
          inviteCode,
          inviteExpiresAt,
        });
        await roomMemberRepository.join(created.id, parsedUserId, null);
        return created;
      },
    );
    return {
      id: room.id.toString(),
      title: room.title,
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
    const isSaved = await this.roomMemberRepository.markRead(
      roomId,
      parseUserId(userId),
      messageId,
    );
    // 이미 더 뒤까지 읽었으면 괜찮지만, 확인한 뒤에 방을 나갔으면 저장되지 않은 것이라 성공으로 답하지 않는다.
    if (!isSaved) {
      await this.assertMember(userId, roomId);
    }
  }

  // 멤버인지 확인하고, 방을 잠근 채로 onEnter(실시간 메시지를 받기 시작하는 일)를 실행한다.
  // 나가기도 같은 방을 잠그므로 확인과 onEnter 사이에 끼어들 수 없다.
  // 먼저 나갔으면 여기서 거부되고, 나중에 나가면 onEnter 가 끝난 뒤라 room.controller.ts 가 소켓을 뺀다.
  async enter(userId: string, roomId: number, onEnter: () => Promise<void>): Promise<void> {
    const id = parseUserId(userId);
    await this.transactionRepository.run(async ({ roomRepository, roomMemberRepository }) => {
      const isLocked = await roomRepository.lockActive(roomId);
      if (!isLocked || !(await roomMemberRepository.isActiveMember(roomId, id))) {
        throw roomNotFound();
      }
      await onEnter();
    });
  }

  // 방에서 나간다. 방장 넘기기와 빈 방 지우기는 leaveLockedRoom 이 한다.
  // 메시지를 보낼 때처럼 방을 잠가서, 여러 명이 동시에 나가도 하나씩 처리한다.
  // 그래야 이미 나간 사람이 방장이 되는 일이 없다.
  async leave(userId: string, roomId: number): Promise<void> {
    const id = parseUserId(userId);
    await this.transactionRepository.run(async ({ roomRepository, roomMemberRepository }) => {
      const isLocked = await roomRepository.lockActive(roomId);
      if (!isLocked || !(await roomMemberRepository.isActiveMember(roomId, id))) {
        throw roomNotFound();
      }

      await leaveLockedRoom({ roomRepository, roomMemberRepository }, roomId, id);
    });
  }
}
