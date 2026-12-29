// 테스트 전용: 방과 멤버를 메모리로 흉내 낸다. memberIds 는 먼저 들어온 순서다.
export type MemoryRoom = { ownerId: number; memberIds: number[]; isDeleted: boolean };

export function createMemoryRoomRepositories(rooms = new Map<number, MemoryRoom>()) {
  const findActive = (roomId: number) => {
    const room = rooms.get(roomId);
    return room && !room.isDeleted ? room : undefined;
  };

  return {
    rooms,
    roomRepository: {
      // 메모리에서는 잠글 것이 없다. 지우지 않은 방인지만 알려 준다.
      lockActive: async (roomId: number) => findActive(roomId) !== undefined,
      transferOwner: async (roomId: number, fromUserId: number, toUserId: number) => {
        const room = rooms.get(roomId);
        if (room?.ownerId === fromUserId) {
          room.ownerId = toUserId;
        }
      },
      softDelete: async (roomId: number) => {
        const room = rooms.get(roomId);
        if (room) {
          room.isDeleted = true;
        }
      },
    },
    roomMemberRepository: {
      findActiveRoomIds: async (userId: number) =>
        [...rooms.keys()]
          .filter((roomId) => findActive(roomId)?.memberIds.includes(userId))
          .toSorted((a, b) => a - b),
      leave: async (roomId: number, userId: number) => {
        const room = rooms.get(roomId);
        if (room) {
          room.memberIds = room.memberIds.filter((memberId) => memberId !== userId);
        }
      },
      findOldestActiveUserId: async (roomId: number) => rooms.get(roomId)?.memberIds[0] ?? null,
    },
  };
}
