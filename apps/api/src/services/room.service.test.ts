import { describe, expect, it } from 'vitest';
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
  const roomService = new RoomService({
    roomMemberRepository,
    transactionRepository: { run: (work) => work({ roomRepository, roomMemberRepository }) },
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
