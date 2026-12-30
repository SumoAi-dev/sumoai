import { once } from 'node:events';
import { createServer } from 'node:http';
import { MESSAGE_MAX_LENGTH, type ChatMessage, type SocketAck } from '@sumo-ai/shared';
import { io as connect, type ManagerOptions, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSocketServer } from './socket.ts';
import { env } from '#common/config/env.ts';
import { MessageSocketController, RoomSocketController } from '#controllers';
import { createSocketAuth } from '#middlewares';
import { SocketProvider, TokenProvider } from '#providers';
import type { UserRepository, UserWithPassword } from '#repositories';
import { RoomService, type MessageService } from '#services';

const USER_ID = '7';
const OTHER_USER_ID = '8';
const ROOM_ID = '1';
const MESSAGE: ChatMessage = {
  id: '100',
  clientMessageId: '3f0b8a52-6c1e-4a57-9d0e-2b7c5f1a9e34',
  roomId: ROOM_ID,
  senderType: 'user',
  sender: { id: USER_ID, nickname: '재영', photoUrl: null },
  type: 'text',
  content: '안녕',
  createdAt: '2026-12-24T03:00:00.000Z',
};
const SEND_REQUEST = {
  roomId: ROOM_ID,
  content: '안녕',
  clientMessageId: '3f0b8a52-6c1e-4a57-9d0e-2b7c5f1a9e34',
};

const makeUser = (id: number, passwordHash: string | null): UserWithPassword => ({
  id,
  provider: 'email',
  providerUserId: null,
  nickname: '재영',
  email: null,
  profileImageUrl: null,
  deletedAt: null,
  suspendedAt: null,
  role: 'user',
  passwordHash,
});

const notUsed = () => Promise.reject(new Error('쓰지 않음'));

async function join(socket: Socket, payload: unknown): Promise<SocketAck> {
  return socket.timeout(1000).emitWithAck('room:join', payload);
}

// 이 메시지가 올 때까지 받은 message:new 를 모은다. 소켓은 보낸 순서대로 받으므로,
// 이것이 왔다면 앞서 보낸 메시지도 이미 다 온 것이다.
const LAST_MESSAGE: ChatMessage = { ...MESSAGE, id: 'last' };

function collectMessages(socket: Socket): Promise<ChatMessage[]> {
  const messages: ChatMessage[] = [];
  return new Promise((resolve) => {
    socket.on('message:new', (message: ChatMessage) => {
      if (message.id === LAST_MESSAGE.id) {
        resolve(messages);
      } else {
        messages.push(message);
      }
    });
  });
}

// 서버가 끊을 때까지 기다린다. 서버가 끊으면 앱에는 이 이유가 오고, 자동으로 재연결되지 않는다.
async function waitForServerDisconnect(socket: Socket) {
  const reason = await new Promise((resolve) => {
    socket.on('disconnect', resolve);
  });
  expect(reason).toBe('io server disconnect');
}

describe('createSocketServer', () => {
  const tokenProvider = new TokenProvider({ env });
  const isActiveMember = vi.fn<(roomId: number, userId: number) => Promise<boolean>>();
  const isActive = vi.fn<(userId: string) => Promise<boolean>>();
  const findByIdWithPassword = vi.fn<UserRepository['findByIdWithPassword']>();
  const send = vi.fn<MessageService['send']>();
  const socketProvider = new SocketProvider();
  let io: ReturnType<typeof createSocketServer>;
  let clients: Socket[] = [];
  let url: string;

  beforeEach(async () => {
    const server = createServer();
    // 7번 사용자는 1번 방에만 있다
    isActiveMember.mockImplementation(
      async (roomId, userId) => roomId === Number(ROOM_ID) && userId === Number(USER_ID),
    );
    isActive.mockResolvedValue(true);
    findByIdWithPassword.mockImplementation(async (id) => makeUser(id, null));
    const roomService = new RoomService({
      roomRepository: { findWithMembers: notUsed, findByInviteCode: notUsed },
      roomMemberRepository: { isActiveMember, findJoinedRooms: notUsed, markRead: notUsed },
      messageRepository: { findByIds: notUsed, countUnread: notUsed },
      transactionRepository: {
        run: (work) =>
          work({
            userRepository: { lockActive: notUsed },
            roomRepository: {
              create: notUsed,
              findInvite: notUsed,
              findByInviteCode: notUsed,
              updateInvite: notUsed,
              lockActive: async () => true,
              transferOwner: notUsed,
              softDelete: notUsed,
            },
            roomMemberRepository: {
              isActiveMember,
              leave: notUsed,
              join: notUsed,
              findOldestActiveUserId: notUsed,
            },
          }),
      },
    });
    io = createSocketServer(server, {
      socketAuth: createSocketAuth({
        tokenProvider,
        userRepository: { findByIdWithPassword },
      }),
      socketProvider,
      userService: { isActive },
      roomSocketController: new RoomSocketController({ roomService }),
      messageSocketController: new MessageSocketController({ messageService: { send } }),
    });
    // 0 을 넘기면 비어 있는 포트를 골라 준다
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');

    const address = server.address();
    if (address === null || typeof address === 'string') {
      throw new Error('테스트 서버의 포트를 알 수 없습니다.');
    }
    url = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    clients.forEach((client) => client.disconnect());
    clients = [];
    isActiveMember.mockReset();
    isActive.mockReset();
    findByIdWithPassword.mockReset();
    send.mockReset();
    await io.close();
  });

  // 연결을 시작만 한다. 연결되자마자 오는 이벤트를 놓치지 않으려면 이 소켓에 바로 리스너를 단다.
  function openSocket(
    auth: Record<string, unknown>,
    transports: ManagerOptions['transports'] = ['websocket'],
  ): Socket {
    const socket = connect(url, { transports, auth, reconnection: false });
    clients.push(socket);
    return socket;
  }

  // 연결되면 소켓을 돌려주고, 거부되면 connect_error 의 에러를 던진다.
  function connectWith(
    auth: Record<string, unknown>,
    transports?: ManagerOptions['transports'],
  ): Promise<Socket> {
    const socket = openSocket(auth, transports);
    return new Promise((resolve, reject) => {
      socket.on('connect', () => resolve(socket));
      socket.on('connect_error', reject);
    });
  }

  async function connectAsUser() {
    return connectWith({ token: await tokenProvider.signAccessToken(USER_ID) });
  }

  // 보내는 소켓과, 같은 방 · 다른 방에 있는 소켓
  async function setupRoom() {
    const [sender, member, outsider] = await Promise.all([
      connectAsUser(),
      connectAsUser(),
      connectAsUser(),
    ]);
    await Promise.all([join(sender, { roomId: ROOM_ID }), join(member, { roomId: ROOM_ID })]);
    const arrivals = Promise.all([sender, member, outsider].map(collectMessages));

    // 각 소켓이 지금까지 받은 메시지
    const getReceived = async () => {
      io.emit('message:new', LAST_MESSAGE);
      const [bySender, byMember, byOutsider] = await arrivals;
      return { sender: bySender, member: byMember, outsider: byOutsider };
    };
    return { sender, getReceived };
  }

  it('올바른 토큰이면 연결되고 socket.data 에 사용자 id 가 들어간다', async () => {
    const token = await tokenProvider.signAccessToken(USER_ID);
    const socket = await connectWith({ token });

    expect(io.sockets.sockets.get(socket.id ?? '')?.data.userId).toBe(USER_ID);
  });

  it('비밀번호를 바꾸기 전에 받은 토큰이면 거부한다', async () => {
    findByIdWithPassword.mockImplementation(async (id) => makeUser(id, 'new-hash'));

    const oldToken = await tokenProvider.signAccessToken(USER_ID, 'old-hash');
    await expect(connectWith({ token: oldToken })).rejects.toThrow('AUTH_REQUIRED');
    const newToken = await tokenProvider.signAccessToken(USER_ID, 'new-hash');
    await connectWith({ token: newToken });
  });

  it('앱이 보낸 userId 는 쓰지 않고 토큰의 사용자 id 를 쓴다', async () => {
    const token = await tokenProvider.signAccessToken(USER_ID);
    const socket = await connectWith({ token, userId: '999' });

    expect(io.sockets.sockets.get(socket.id ?? '')?.data.userId).toBe(USER_ID);
  });

  it.each([
    ['토큰이 없으면', {}],
    ['토큰이 문자열이 아니면', { token: 123 }],
    ['토큰이 올바르지 않으면', { token: 'wrong-token' }],
  ])('%s 거부한다', async (_name, auth) => {
    await expect(connectWith(auth)).rejects.toThrow('AUTH_REQUIRED');
    expect(io.sockets.sockets.size).toBe(0);
  });

  it('만료된 토큰이면 거부한다', async () => {
    const expiredTokenProvider = new TokenProvider({ env: { ...env, accessTokenTtlSeconds: -60 } });
    const token = await expiredTokenProvider.signAccessToken(USER_ID);

    await expect(connectWith({ token })).rejects.toThrow('AUTH_REQUIRED');
  });

  it('토큰이 올바라도 롱폴링 연결은 받지 않는다', async () => {
    const token = await tokenProvider.signAccessToken(USER_ID);

    await expect(connectWith({ token }, ['polling'])).rejects.toThrow('xhr poll error');
  });

  describe('서버가 끊기', () => {
    it('토큰이 만료되면 연결을 끊는다', async () => {
      const shortTokenProvider = new TokenProvider({ env: { ...env, accessTokenTtlSeconds: 2 } });
      const token = await shortTokenProvider.signAccessToken(USER_ID);
      const [expiring, other] = await Promise.all([connectWith({ token }), connectAsUser()]);

      await waitForServerDisconnect(expiring);

      expect(other.connected).toBe(true);
    });

    it('탈퇴한 사용자가 만료 전 토큰으로 다시 연결하면 끊는다', async () => {
      isActive.mockResolvedValue(false);

      const token = await tokenProvider.signAccessToken(USER_ID);
      await waitForServerDisconnect(openSocket({ token }));

      expect(isActive).toHaveBeenCalledWith(USER_ID);
    });

    it('탈퇴했는지 확인하는 동안 disconnectUser 를 불러도 끊는다', async () => {
      // 확인이 끝나지 않은 상태로 둔다
      isActive.mockReturnValue(new Promise(() => {}));
      const disconnected = waitForServerDisconnect(await connectAsUser());

      socketProvider.disconnectUser(USER_ID);

      await disconnected;
    });

    it('탈퇴했는지 확인하지 못하면 끊고 서버는 꺼지지 않는다', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      isActive.mockRejectedValueOnce(new Error('db 오류'));

      const token = await tokenProvider.signAccessToken(USER_ID);
      await waitForServerDisconnect(openSocket({ token }));

      expect((await connectAsUser()).connected).toBe(true);
      consoleError.mockRestore();
    });

    it('disconnectUser 는 그 사용자의 모든 기기를 끊고 다른 사용자는 그대로 둔다', async () => {
      const otherToken = await tokenProvider.signAccessToken(OTHER_USER_ID);
      const [phone, tablet, other] = await Promise.all([
        connectAsUser(),
        connectAsUser(),
        connectWith({ token: otherToken }),
      ]);
      const disconnected = Promise.all([phone, tablet].map(waitForServerDisconnect));

      socketProvider.disconnectUser(USER_ID);
      await disconnected;

      expect(other.connected).toBe(true);
    });

    it('removeUserFromRoom 은 그 방의 메시지만 막고 연결과 다른 방은 유지한다', async () => {
      isActiveMember.mockResolvedValue(true);
      const otherToken = await tokenProvider.signAccessToken(OTHER_USER_ID);
      const [leaver, stayer] = await Promise.all([
        connectAsUser(),
        connectWith({ token: otherToken }),
      ]);
      await Promise.all([
        join(leaver, { roomId: ROOM_ID }),
        join(leaver, { roomId: '2' }),
        join(stayer, { roomId: ROOM_ID }),
      ]);
      const arrivals = Promise.all([leaver, stayer].map(collectMessages));
      const otherRoomMessage: ChatMessage = { ...MESSAGE, id: '101', roomId: '2' };

      socketProvider.removeUserFromRoom(USER_ID, Number(ROOM_ID));
      io.to(`room:${ROOM_ID}`).emit('message:new', MESSAGE);
      io.to('room:2').emit('message:new', otherRoomMessage);
      io.emit('message:new', LAST_MESSAGE);

      expect(await arrivals).toEqual([[otherRoomMessage], [MESSAGE]]);
      expect(leaver.connected).toBe(true);
    });
  });

  describe('room:join', () => {
    it('멤버면 방에 들어가고, 그 방으로 보낸 이벤트를 받는다', async () => {
      const socket = await connectAsUser();
      const received = new Promise((resolve) => {
        socket.on('message:new', resolve);
      });

      expect(await join(socket, { roomId: ROOM_ID })).toEqual({ ok: true });

      io.to(`room:${ROOM_ID}`).emit('message:new', MESSAGE);
      expect(await received).toEqual(MESSAGE);
    });

    it('멤버가 아니면 거부하고 방에 넣지 않는다', async () => {
      const socket = await connectAsUser();

      expect(await join(socket, { roomId: '2' })).toMatchObject({
        ok: false,
        error: { code: 'ROOM_NOT_FOUND' },
      });
      expect(io.sockets.adapter.rooms.has('room:2')).toBe(false);
    });

    it.each([undefined, {}, { roomId: 1 }, { roomId: 'abc' }, { roomId: '0' }])(
      '방 id 가 올바르지 않으면 거부한다: %j',
      async (payload) => {
        const socket = await connectAsUser();

        expect(await join(socket, payload)).toMatchObject({
          ok: false,
          error: { code: 'VALIDATION_FAILED' },
        });
        expect(isActiveMember).not.toHaveBeenCalled();
      },
    );

    it('DB 오류가 나도 내용을 숨겨서 알리고 연결은 유지한다', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      isActiveMember.mockRejectedValueOnce(new Error('db 비밀 정보'));
      const socket = await connectAsUser();

      expect(await join(socket, { roomId: ROOM_ID })).toEqual({
        ok: false,
        error: { code: 'INTERNAL_ERROR', message: '잠시 후 다시 시도해 주세요.' },
      });
      expect(socket.connected).toBe(true);
      consoleError.mockRestore();
    });

    it('ack 없이 보내도 서버가 꺼지지 않는다', async () => {
      const socket = await connectAsUser();
      socket.emit('room:join', { roomId: '2' });

      expect(await join(socket, { roomId: ROOM_ID })).toEqual({ ok: true });
    });
  });

  describe('message:send', () => {
    it('저장된 메시지를 보낸 사람은 ack 로, 같은 방의 다른 소켓은 message:new 로 받는다', async () => {
      send.mockResolvedValue({ message: MESSAGE, isNew: true });
      const { sender, getReceived } = await setupRoom();

      const ack = await sender.timeout(1000).emitWithAck('message:send', SEND_REQUEST);

      expect(ack).toEqual({ ok: true, message: MESSAGE });
      expect(await getReceived()).toEqual({ sender: [], member: [MESSAGE], outsider: [] });
      expect(send).toHaveBeenCalledWith(USER_ID, { ...SEND_REQUEST, roomId: Number(ROOM_ID) });
    });

    it('이미 저장한 메시지를 다시 보내면 ack 만 돌려주고 또 알리지 않는다', async () => {
      send.mockResolvedValue({ message: MESSAGE, isNew: false });
      const { sender, getReceived } = await setupRoom();

      const ack = await sender.timeout(1000).emitWithAck('message:send', SEND_REQUEST);

      expect(ack).toEqual({ ok: true, message: MESSAGE });
      expect((await getReceived()).member).toEqual([]);
    });

    it('저장에 실패하면 아무에게도 알리지 않는다', async () => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      send.mockRejectedValue(new Error('db 오류'));
      const { sender, getReceived } = await setupRoom();

      const ack = await sender.timeout(1000).emitWithAck('message:send', SEND_REQUEST);

      expect(ack).toMatchObject({ ok: false, error: { code: 'INTERNAL_ERROR' } });
      expect((await getReceived()).member).toEqual([]);
      consoleError.mockRestore();
    });

    it.each([
      ['빈 메시지', { content: '' }],
      ['공백만 있는 메시지', { content: '  \n ' }],
      ['너무 긴 메시지', { content: '가'.repeat(MESSAGE_MAX_LENGTH + 1) }],
      ['UUID 가 아닌 clientMessageId', { clientMessageId: 'abc' }],
      ['올바르지 않은 방 id', { roomId: 'abc' }],
    ])('%s 는 저장하지 않고 거부한다', async (_name, wrong) => {
      const socket = await connectAsUser();

      const ack = await socket
        .timeout(1000)
        .emitWithAck('message:send', { ...SEND_REQUEST, ...wrong });

      expect(ack).toMatchObject({ ok: false, error: { code: 'VALIDATION_FAILED' } });
      expect(send).not.toHaveBeenCalled();
    });
  });
});
