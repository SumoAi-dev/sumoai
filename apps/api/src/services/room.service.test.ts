import { describe, expect, it, vi } from 'vitest';
import { RoomService } from './room.service.ts';

const ROOM_ID = 1;

// 1번 방에 userIds 순서대로 들어와 있고, 맨 앞이 방장인 상태
function setup(userIds: number[]) {
  const room = { ownerId: userIds[0], isDeleted: false, members: [...userIds] };
  const roomMemberRepository = {
    isActiveMember: async (roomId: number, userId: number) =>
      roomId === ROOM_ID && !room.isDeleted && room.members.includes(userId),
    leave: async (_roomId: number, userId: number) => {
      room.members = room.members.filter((member) => member !== userId);
    },
    findOldestActiveUserId: async () => room.members[0] ?? null,
  };
  const roomRepository = {
    lockActive: async (roomId: number) => roomId === ROOM_ID && !room.isDeleted,
    transferOwner: async (_roomId: number, fromUserId: number, toUserId: number) => {
      if (room.ownerId === fromUserId) {
        room.ownerId = toUserId;
      }
    },
    softDelete: async () => {
      room.isDeleted = true;
    },
  };
  // 방 잠금처럼, 앞선 트랜잭션이 끝난 뒤 다음 것을 실행한다.
  let last: Promise<unknown> = Promise.resolve();
  const roomService = new RoomService({
    roomMemberRepository,
    transactionRepository: {
      run: (work) => {
        const result = last.then(() => work({ roomRepository, roomMemberRepository }));
        last = result.catch(() => {});
        return result;
      },
    },
  });
  return { roomService, room };
}

describe('RoomService 방 나가기', () => {
  it('방장이 아닌 멤버가 나가면 방장은 그대로다', async () => {
    const { roomService, room } = setup([7, 8, 9]);

    await roomService.leave('8', ROOM_ID);

    expect(room).toEqual({ ownerId: 7, isDeleted: false, members: [7, 9] });
  });

  it('방장이 나가면 가장 먼저 들어온 멤버가 방장이 된다', async () => {
    const { roomService, room } = setup([7, 8, 9]);

    await roomService.leave('7', ROOM_ID);

    expect(room).toEqual({ ownerId: 8, isDeleted: false, members: [8, 9] });
  });

  it('마지막 사람이 나가면 방을 지운다', async () => {
    const { roomService, room } = setup([7]);

    await roomService.leave('7', ROOM_ID);

    expect(room).toMatchObject({ isDeleted: true, members: [] });
  });

  it.each([
    ['멤버가 아니면', '10', ROOM_ID],
    ['방이 없으면', '7', 2],
  ])('%s ROOM_NOT_FOUND', async (_name, userId, roomId) => {
    const { roomService, room } = setup([7, 8]);

    await expect(roomService.leave(userId, roomId)).rejects.toMatchObject({
      code: 'ROOM_NOT_FOUND',
    });
    expect(room.members).toEqual([7, 8]);
  });
});

describe('RoomService 입장', () => {
  it('입장하는 도중에 나가면 입장이 끝난 뒤 나간다', async () => {
    const { roomService, room } = setup([7, 8]);
    const membersOnEnter: number[][] = [];

    const entering = roomService.enter('8', ROOM_ID, async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      membersOnEnter.push(room.members);
    });
    await Promise.all([entering, roomService.leave('8', ROOM_ID)]);

    expect(membersOnEnter).toEqual([[7, 8]]);
    expect(room.members).toEqual([7]);
  });

  it('먼저 나갔으면 onEnter 를 실행하지 않는다', async () => {
    const { roomService } = setup([7, 8]);
    const onEnter = vi.fn(async () => {});

    const leaving = roomService.leave('8', ROOM_ID);
    await expect(roomService.enter('8', ROOM_ID, onEnter)).rejects.toMatchObject({
      code: 'ROOM_NOT_FOUND',
    });
    await leaving;

    expect(onEnter).not.toHaveBeenCalled();
  });

  it('방이 없으면 ROOM_NOT_FOUND', async () => {
    const { roomService } = setup([7]);

    await expect(roomService.enter('7', 2, async () => {})).rejects.toMatchObject({
      code: 'ROOM_NOT_FOUND',
    });
  });
});
