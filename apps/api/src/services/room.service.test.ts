import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  JoinedRoom,
  MessageRecord,
  RoomMemberRepository,
  RoomRepository,
  User,
  UserRepository,
} from '#repositories';
import { RoomService } from './room.service.ts';

const ROOM_ID = 1;
const VALID_INVITE = {
  inviteCode: 'old-code-1',
  inviteExpiresAt: new Date('2026-12-08T00:00:00.000Z'),
};

const makeUser = (id: number): User => ({
  id,
  provider: 'google',
  providerUserId: `google-${id}`,
  nickname: null,
  email: null,
  profileImageUrl: null,
  deletedAt: null,
  suspendedAt: null,
  role: 'user',
});

// DB 의 줄 잠금 흉내. 같은 key 를 먼저 잠근 쪽이 풀 때까지 기다린 뒤, 잠금을 푸는 함수를 돌려준다.
function createLock() {
  const lastByKey = new Map<string, Promise<void>>();
  return async (key: string): Promise<() => void> => {
    const previous = lastByKey.get(key);
    let release: (() => void) | undefined;
    lastByKey.set(
      key,
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    await previous;
    return () => release?.();
  };
}

// 1번 방에 userIds 순서대로 들어와 있고, 맨 앞이 방장인 상태
function setup(userIds: number[]) {
  const room = { ownerId: userIds[0], isDeleted: false, members: [...userIds] };
  const withdrawnUserIds = new Set<number>();
  const invite = { ...VALID_INVITE };
  const roomMemberRepository = {
    isActiveMember: async (roomId: number, userId: number) =>
      roomId === ROOM_ID && !room.isDeleted && room.members.includes(userId),
    leave: async (_roomId: number, userId: number) => {
      room.members = room.members.filter((member) => member !== userId);
    },
    join: vi.fn<RoomMemberRepository['join']>(async (_roomId, userId) => {
      room.members.push(userId);
    }),
    findOldestActiveUserId: async () => room.members[0] ?? null,
    findJoinedRooms: async () => [],
    markRead: async () => true,
  };
  const roomRepository = {
    create: async ({ title }: { title: string }) => ({ id: ROOM_ID, title }),
    findInvite: async () => ({ ...invite }),
    findByInviteCode: vi.fn<RoomRepository['findByInviteCode']>(async (inviteCode) =>
      inviteCode === invite.inviteCode && !room.isDeleted
        ? {
            id: ROOM_ID,
            title: '일본 여행 방',
            inviteExpiresAt: invite.inviteExpiresAt,
            lastMessageId: 30,
            memberCount: room.members.length,
          }
        : null,
    ),
    updateInvite: vi.fn(async (_roomId: number, inviteCode: string, inviteExpiresAt: Date) => {
      Object.assign(invite, { inviteCode, inviteExpiresAt });
    }),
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
  const userRepository = {
    lockActive: async (id: number) => (withdrawnUserIds.has(id) ? null : makeUser(id)),
  };
  const lock = createLock();
  const roomService = new RoomService({
    roomRepository: { findWithMembers: async () => null, findByInviteCode: async () => null },
    roomMemberRepository,
    messageRepository: { findByIds: async () => [], countUnread: async () => new Map() },
    transactionRepository: {
      // 트랜잭션은 동시에 실행되고, lockActive 를 부른 곳에서만 기다린다. 잠금은 트랜잭션이 끝나면 풀린다.
      // 그래서 서비스가 잠금을 빠뜨리면 동시 요청 테스트가 실패한다.
      run: async (work) => {
        const releases: (() => void)[] = [];
        try {
          return await work({
            userRepository: {
              lockActive: async (id) => {
                releases.push(await lock(`user:${id}`));
                return userRepository.lockActive(id);
              },
            },
            roomRepository: {
              ...roomRepository,
              lockActive: async (id) => {
                releases.push(await lock(`room:${id}`));
                return roomRepository.lockActive(id);
              },
            },
            roomMemberRepository,
          });
        } finally {
          for (const release of releases) {
            release();
          }
        }
      },
    },
  });
  return {
    roomService,
    room,
    invite,
    withdrawnUserIds,
    updateInvite: roomRepository.updateInvite,
    findByInviteCode: roomRepository.findByInviteCode,
    join: roomMemberRepository.join,
  };
}

const notUsed = () => Promise.reject(new Error('쓰지 않음'));

// 새로 만든 방의 id 가 5 인 상태
function setupCreate() {
  const createRoom = vi
    .fn<RoomRepository['create']>()
    .mockImplementation(async ({ title }) => ({ id: 5, title }));
  const join = vi.fn<RoomMemberRepository['join']>().mockResolvedValue();
  const lockActiveUser = vi
    .fn<UserRepository['lockActive']>()
    .mockImplementation(async (id) => makeUser(id));
  const roomService = new RoomService({
    roomRepository: { findWithMembers: notUsed, findByInviteCode: notUsed },
    roomMemberRepository: { isActiveMember: notUsed, findJoinedRooms: notUsed, markRead: notUsed },
    messageRepository: { findByIds: notUsed, countUnread: notUsed },
    transactionRepository: {
      run: (work) =>
        work({
          userRepository: { lockActive: lockActiveUser },
          roomRepository: {
            create: createRoom,
            findInvite: notUsed,
            findByInviteCode: notUsed,
            updateInvite: notUsed,
            lockActive: notUsed,
            transferOwner: notUsed,
            softDelete: notUsed,
          },
          roomMemberRepository: {
            isActiveMember: notUsed,
            join,
            leave: notUsed,
            findOldestActiveUserId: notUsed,
          },
        }),
    },
  });
  return { roomService, createRoom, join, lockActiveUser };
}

describe('RoomService 방 만들기', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('만든 사람이 방장이자 첫 멤버가 되고, 방 id 는 문자열로 돌려준다', async () => {
    const { roomService, createRoom, join } = setupCreate();

    const room = await roomService.create('7', '일본 여행 방');

    expect(room).toEqual({ id: '5', title: '일본 여행 방' });
    expect(createRoom).toHaveBeenCalledWith(
      expect.objectContaining({ title: '일본 여행 방', ownerId: 7 }),
    );
    // 새 방에는 메시지가 없어서 읽은 곳은 null
    expect(join).toHaveBeenCalledExactlyOnceWith(5, 7, null);
  });

  it('10자리 초대 코드를 7일 뒤 만료로 저장한다', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-01T00:00:00.000Z'), toFake: ['Date'] });
    const { roomService, createRoom } = setupCreate();

    await roomService.create('7', '일본 여행 방');

    expect(createRoom).toHaveBeenCalledWith(
      expect.objectContaining({
        inviteCode: expect.stringMatching(/^[\w-]{10}$/),
        inviteExpiresAt: new Date('2026-12-08T00:00:00.000Z'),
      }),
    );
  });

  it('방마다 초대 코드가 다르다', async () => {
    const { roomService, createRoom } = setupCreate();

    await roomService.create('7', '첫 번째 방');
    await roomService.create('7', '두 번째 방');

    const codes = createRoom.mock.calls.map(([input]) => input.inviteCode);
    expect(new Set(codes).size).toBe(2);
  });

  it('방장을 멤버로 넣지 못하면 방 만들기도 실패한다', async () => {
    const { roomService, join } = setupCreate();
    join.mockRejectedValue(new Error('저장 실패'));

    await expect(roomService.create('7', '일본 여행 방')).rejects.toThrow('저장 실패');
  });

  it('탈퇴한 사용자는 토큰이 남아 있어도 방을 만들 수 없다', async () => {
    const { roomService, createRoom, join, lockActiveUser } = setupCreate();
    lockActiveUser.mockResolvedValue(null);

    await expect(roomService.create('7', '일본 여행 방')).rejects.toMatchObject({
      status: 404,
      code: 'USER_NOT_FOUND',
    });
    expect(createRoom).not.toHaveBeenCalled();
    expect(join).not.toHaveBeenCalled();
  });
});

const setNow = (now: string) => vi.useFakeTimers({ now: new Date(now), toFake: ['Date'] });

describe('RoomService 초대 코드', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('만료 전이면 있던 코드를 그대로 돌려준다', async () => {
    setNow('2026-12-07T23:59:59.999Z');
    const { roomService, updateInvite } = setup([7, 8]);

    // 방장이 아닌 멤버도 받을 수 있다
    const invite = await roomService.getInvite('8', ROOM_ID);

    expect(invite).toEqual({
      inviteCode: 'old-code-1',
      inviteExpiresAt: '2026-12-08T00:00:00.000Z',
    });
    expect(updateInvite).not.toHaveBeenCalled();
  });

  it('만료되면 7일 뒤에 만료되는 새 코드를 저장하고 돌려준다', async () => {
    // 만료 시각이 된 순간부터 만료다
    setNow('2026-12-08T00:00:00.000Z');
    const { roomService, invite: saved } = setup([7]);

    const invite = await roomService.getInvite('7', ROOM_ID);

    expect(invite.inviteCode).toMatch(/^[\w-]{10}$/);
    expect(invite.inviteCode).not.toBe('old-code-1');
    expect(invite.inviteExpiresAt).toBe('2026-12-15T00:00:00.000Z');
    expect(saved).toEqual({
      inviteCode: invite.inviteCode,
      inviteExpiresAt: new Date(invite.inviteExpiresAt),
    });
  });

  it('만료된 뒤 여러 명이 동시에 눌러도 같은 코드를 받는다', async () => {
    setNow('2026-12-09T00:00:00.000Z');
    const { roomService, updateInvite } = setup([7, 8]);

    const [first, second] = await Promise.all([
      roomService.getInvite('7', ROOM_ID),
      roomService.getInvite('8', ROOM_ID),
    ]);

    expect(first).toEqual(second);
    expect(updateInvite).toHaveBeenCalledOnce();
  });

  it.each([
    ['멤버가 아니면', '10', ROOM_ID],
    ['방이 없으면', '7', 2],
  ])('%s ROOM_NOT_FOUND 이고 코드를 바꾸지 않는다', async (_name, userId, roomId) => {
    setNow('2026-12-09T00:00:00.000Z');
    const { roomService, updateInvite } = setup([7, 8]);

    await expect(roomService.getInvite(userId, roomId)).rejects.toMatchObject({
      code: 'ROOM_NOT_FOUND',
    });
    expect(updateInvite).not.toHaveBeenCalled();
  });
});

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

function createMessage(id: number, createdAt: string): MessageRecord {
  return {
    id,
    clientMessageId: null,
    roomId: ROOM_ID,
    senderType: 'user',
    sender: { id: 8, nickname: '민지', profileImageUrl: null },
    type: 'text',
    content: `메시지 ${id}`,
    createdAt: new Date(createdAt),
  };
}

function createJoinedRoom(id: number, input: Partial<JoinedRoom> = {}): JoinedRoom {
  return {
    id,
    title: `방 ${id}`,
    lastMessageId: null,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    lastReadMessageId: null,
    ...input,
  };
}

function setupQueries(joinedRooms: JoinedRoom[], messages: MessageRecord[] = []) {
  const countUnread = vi.fn(async () => new Map([[1, 3]]));
  const findWithMembers = vi.fn(async (id: number) => ({
    id,
    title: '일본 여행 방',
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    members: [{ id: 7, nickname: '재영', profileImageUrl: 'https://example.com/7.png' }],
  }));
  const findByInviteCode = vi.fn(async (inviteCode: string) =>
    inviteCode === VALID_INVITE.inviteCode
      ? {
          id: ROOM_ID,
          title: '일본 여행 방',
          inviteExpiresAt: VALID_INVITE.inviteExpiresAt,
          lastMessageId: 30,
          memberCount: 3,
        }
      : null,
  );
  const markRead = vi.fn(async () => true);
  const isActiveMember = vi.fn(async (_roomId: number, userId: number) => userId === 7);
  const roomService = new RoomService({
    roomRepository: { findWithMembers, findByInviteCode },
    roomMemberRepository: {
      isActiveMember,
      findJoinedRooms: async () => joinedRooms,
      markRead,
    },
    messageRepository: {
      findByIds: async (ids) => messages.filter((message) => ids.includes(message.id)),
      countUnread,
    },
    transactionRepository: { run: () => Promise.reject(new Error('쓰지 않음')) },
  });
  return { roomService, countUnread, findWithMembers, markRead, isActiveMember };
}

describe('RoomService 방 조회', () => {
  it('최근에 대화한 방이 앞이고, 메시지가 없는 방은 만든 시각으로 순서를 정한다', async () => {
    const { roomService } = setupQueries(
      [
        createJoinedRoom(1, { lastMessageId: 10 }),
        createJoinedRoom(2, { createdAt: new Date('2026-12-15T00:00:00.000Z') }),
        createJoinedRoom(3, { lastMessageId: 11 }),
      ],
      [
        createMessage(10, '2026-12-10T00:00:00.000Z'),
        createMessage(11, '2026-12-20T00:00:00.000Z'),
      ],
    );

    const { rooms } = await roomService.list('7');

    expect(rooms.map((room) => [room.id, room.lastMessage?.id ?? null])).toEqual([
      ['3', '11'],
      ['2', null],
      ['1', '10'],
    ]);
  });

  it('방마다 읽은 곳을 넘겨 안 읽은 개수를 세고, 결과에 없는 방은 0 이다', async () => {
    const { roomService, countUnread } = setupQueries([
      createJoinedRoom(1, { lastReadMessageId: 5 }),
      createJoinedRoom(2),
    ]);

    const { rooms } = await roomService.list('7');

    expect(countUnread).toHaveBeenCalledWith(7, [
      { roomId: 1, lastReadMessageId: 5 },
      { roomId: 2, lastReadMessageId: null },
    ]);
    expect(Object.fromEntries(rooms.map((room) => [room.id, room.unreadCount]))).toEqual({
      '1': 3,
      '2': 0,
    });
  });

  it('방 정보를 앱에 보낼 모양으로 돌려준다', async () => {
    const { roomService } = setupQueries([]);

    expect(await roomService.get('7', ROOM_ID)).toEqual({
      id: '1',
      title: '일본 여행 방',
      createdAt: '2026-12-01T00:00:00.000Z',
      members: [{ id: '7', nickname: '재영', photoUrl: 'https://example.com/7.png' }],
    });
  });

  it('멤버가 아니면 방 정보를 찾지 않고 ROOM_NOT_FOUND', async () => {
    const { roomService, findWithMembers } = setupQueries([]);

    await expect(roomService.get('8', ROOM_ID)).rejects.toMatchObject({ code: 'ROOM_NOT_FOUND' });
    expect(findWithMembers).not.toHaveBeenCalled();
  });
});

describe('RoomService 읽음 저장', () => {
  const MESSAGE = createMessage(10, '2026-12-10T00:00:00.000Z');

  it('읽은 메시지를 저장한다', async () => {
    const { roomService, markRead } = setupQueries([], [MESSAGE]);

    await roomService.markRead('7', ROOM_ID, 10);

    expect(markRead).toHaveBeenCalledWith(ROOM_ID, 7, 10);
  });

  it('이미 더 뒤까지 읽었으면 저장하지 않아도 성공이다', async () => {
    const { roomService, markRead } = setupQueries([], [MESSAGE]);
    markRead.mockResolvedValue(false);

    await expect(roomService.markRead('7', ROOM_ID, 10)).resolves.toBeUndefined();
  });

  it('멤버인지 확인한 뒤 방을 나가서 저장하지 못했으면 ROOM_NOT_FOUND', async () => {
    const { roomService, markRead, isActiveMember } = setupQueries([], [MESSAGE]);
    markRead.mockImplementation(async () => {
      isActiveMember.mockResolvedValue(false);
      return false;
    });

    await expect(roomService.markRead('7', ROOM_ID, 10)).rejects.toMatchObject({
      code: 'ROOM_NOT_FOUND',
    });
  });

  it.each([
    ['멤버가 아니면', '8', MESSAGE, 'ROOM_NOT_FOUND'],
    ['다른 방의 메시지면', '7', { ...MESSAGE, roomId: 2 }, 'MESSAGE_NOT_FOUND'],
    ['없는 메시지면', '7', { ...MESSAGE, id: 11 }, 'MESSAGE_NOT_FOUND'],
  ])('%s 저장하지 않는다', async (_name, userId, message, code) => {
    const { roomService, markRead } = setupQueries([], [message]);

    await expect(roomService.markRead(userId, ROOM_ID, 10)).rejects.toMatchObject({ code });
    expect(markRead).not.toHaveBeenCalled();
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

describe('RoomService 초대 조회', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('만료 전이면 방 제목과 인원만 돌려준다', async () => {
    setNow('2026-12-07T23:59:59.999Z');
    const { roomService } = setupQueries([]);

    // 방 id 나 만료 시각처럼 더 알려 주는 값이 없어야 한다
    await expect(roomService.getInvitePreview(VALID_INVITE.inviteCode)).resolves.toEqual({
      title: '일본 여행 방',
      memberCount: 3,
    });
  });

  it('만료 시각이 되면 INVITE_EXPIRED', async () => {
    setNow('2026-12-08T00:00:00.000Z');
    const { roomService } = setupQueries([]);

    await expect(roomService.getInvitePreview(VALID_INVITE.inviteCode)).rejects.toMatchObject({
      status: 410,
      code: 'INVITE_EXPIRED',
    });
  });

  it('없는 코드면 INVITE_NOT_FOUND', async () => {
    const { roomService } = setupQueries([]);

    await expect(roomService.getInvitePreview('no-such-01')).rejects.toMatchObject({
      status: 404,
      code: 'INVITE_NOT_FOUND',
    });
  });
});

describe('RoomService 초대로 참여', () => {
  beforeEach(() => {
    setNow('2026-12-07T23:59:59.999Z');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('새 멤버로 넣고, 이전 대화는 읽은 것으로 저장한다', async () => {
    const { roomService, room, join } = setup([7]);

    await expect(roomService.join('8', VALID_INVITE.inviteCode)).resolves.toEqual({ roomId: '1' });

    expect(room.members).toEqual([7, 8]);
    expect(join).toHaveBeenCalledExactlyOnceWith(ROOM_ID, 8, 30);
  });

  it('나갔던 사람도 다시 들어올 수 있다', async () => {
    const { roomService, room } = setup([7, 8]);
    await roomService.leave('8', ROOM_ID);

    await roomService.join('8', VALID_INVITE.inviteCode);

    expect(room.members).toEqual([7, 8]);
  });

  it('동시에 두 번 눌러도 한 번만 들어가고 둘 다 성공한다', async () => {
    const { roomService, join } = setup([7]);

    const results = await Promise.all([
      roomService.join('8', VALID_INVITE.inviteCode),
      roomService.join('8', VALID_INVITE.inviteCode),
    ]);

    expect(results).toEqual([{ roomId: '1' }, { roomId: '1' }]);
    expect(join).toHaveBeenCalledOnce();
  });

  it('방을 잠근 다른 작업이 끝난 뒤에 들어간다', async () => {
    const { roomService, room } = setup([7]);
    const membersOnEnter: number[][] = [];

    const entering = roomService.enter('7', ROOM_ID, async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      membersOnEnter.push([...room.members]);
    });
    await Promise.all([entering, roomService.join('8', VALID_INVITE.inviteCode)]);

    expect(membersOnEnter).toEqual([[7]]);
    expect(room.members).toEqual([7, 8]);
  });

  it('만료 시각이 되면 들어갈 수 없다', async () => {
    setNow('2026-12-08T00:00:00.000Z');
    const { roomService, join } = setup([7]);

    await expect(roomService.join('8', VALID_INVITE.inviteCode)).rejects.toMatchObject({
      status: 410,
      code: 'INVITE_EXPIRED',
    });
    expect(join).not.toHaveBeenCalled();
  });

  it('이미 멤버면 만료된 코드여도 방 id 를 돌려주고 아무것도 바꾸지 않는다', async () => {
    setNow('2026-12-08T00:00:00.000Z');
    const { roomService, join } = setup([7, 8]);

    await expect(roomService.join('8', VALID_INVITE.inviteCode)).resolves.toEqual({ roomId: '1' });
    expect(join).not.toHaveBeenCalled();
  });

  it('없는 코드면 INVITE_NOT_FOUND', async () => {
    const { roomService } = setup([7]);

    await expect(roomService.join('8', 'no-such-01')).rejects.toMatchObject({
      status: 404,
      code: 'INVITE_NOT_FOUND',
    });
  });

  it('방을 잠그는 사이 코드가 새것으로 바뀌었으면 들어갈 수 없다', async () => {
    const { roomService, invite, findByInviteCode, join } = setup([7]);
    findByInviteCode.mockImplementationOnce(async () => {
      invite.inviteCode = 'new-code-1';
      return {
        id: ROOM_ID,
        title: '일본 여행 방',
        inviteExpiresAt: VALID_INVITE.inviteExpiresAt,
        lastMessageId: 30,
        memberCount: 1,
      };
    });

    await expect(roomService.join('8', VALID_INVITE.inviteCode)).rejects.toMatchObject({
      code: 'INVITE_NOT_FOUND',
    });
    expect(join).not.toHaveBeenCalled();
  });

  it('탈퇴한 사용자는 토큰이 남아 있어도 들어갈 수 없다', async () => {
    const { roomService, withdrawnUserIds, join } = setup([7]);
    withdrawnUserIds.add(8);

    await expect(roomService.join('8', VALID_INVITE.inviteCode)).rejects.toMatchObject({
      status: 404,
      code: 'USER_NOT_FOUND',
    });
    expect(join).not.toHaveBeenCalled();
  });
});
