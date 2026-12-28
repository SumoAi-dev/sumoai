import { HttpError } from '#common/errors/http-error.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type { RoomMemberRepository, RoomRepository, TransactionRunner } from '#repositories';

// 트랜잭션 안에서 쓰는 저장소 메서드
type RoomTransactionRepositories = {
  roomRepository: Pick<RoomRepository, 'lockActive' | 'transferOwner' | 'softDelete'>;
  roomMemberRepository: Pick<
    RoomMemberRepository,
    'isActiveMember' | 'leave' | 'findOldestActiveUserId'
  >;
};

// leaveLockedRoom 이 쓰는 저장소 메서드
export type LeaveRoomRepositories = {
  roomRepository: Pick<RoomRepository, 'transferOwner' | 'softDelete'>;
  roomMemberRepository: Pick<RoomMemberRepository, 'leave' | 'findOldestActiveUserId'>;
};

// 테스트에서 가짜 저장소를 넣을 수 있게 쓰는 메서드만 받는다.
type Deps = {
  roomMemberRepository: Pick<RoomMemberRepository, 'isActiveMember'>;
  transactionRepository: TransactionRunner<RoomTransactionRepositories>;
};

// 방이 없는 것과 멤버가 아닌 것을 구분해 주지 않는다. 구분하면 남의 방이 있는지 알아낼 수 있다.
export function roomNotFound() {
  return new HttpError(404, 'ROOM_NOT_FOUND', '채팅방을 찾을 수 없습니다.');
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
  private readonly roomMemberRepository: Deps['roomMemberRepository'];
  private readonly transactionRepository: Deps['transactionRepository'];

  constructor({ roomMemberRepository, transactionRepository }: Deps) {
    this.roomMemberRepository = roomMemberRepository;
    this.transactionRepository = transactionRepository;
  }

  // 멤버가 아니면 에러를 던진다.
  async assertMember(userId: string, roomId: number): Promise<void> {
    const isMember = await this.roomMemberRepository.isActiveMember(roomId, parseUserId(userId));
    if (!isMember) {
      throw roomNotFound();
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
