import { once } from 'node:events';
import { createServer } from 'node:http';
import type { SocketAck } from '@sumo-ai/shared';
import { io as connect, type ManagerOptions, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSocketServer } from './socket.ts';
import { env } from '#common/config/env.ts';
import { RoomSocketController } from '#controllers';
import { createSocketAuth } from '#middlewares';
import { TokenProvider } from '#providers';
import { RoomService } from '#services';

const USER_ID = '7';
const ROOM_ID = '1';

async function join(socket: Socket, payload: unknown): Promise<SocketAck> {
  return socket.timeout(1000).emitWithAck('room:join', payload);
}

describe('createSocketServer', () => {
  const tokenProvider = new TokenProvider({ env });
  const isActiveMember = vi.fn<(roomId: number, userId: number) => Promise<boolean>>();
  let io: ReturnType<typeof createSocketServer>;
  let client: Socket | undefined;
  let url: string;

  beforeEach(async () => {
    const server = createServer();
    // 7번 사용자는 1번 방에만 있다
    isActiveMember.mockImplementation(
      async (roomId, userId) => roomId === Number(ROOM_ID) && userId === Number(USER_ID),
    );
    const roomService = new RoomService({ roomMemberRepository: { isActiveMember } });
    io = createSocketServer(server, {
      socketAuth: createSocketAuth({ tokenProvider }),
      roomSocketController: new RoomSocketController({ roomService }),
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
    client?.disconnect();
    client = undefined;
    isActiveMember.mockReset();
    await io.close();
  });

  // 연결되면 소켓을 돌려주고, 거부되면 connect_error 의 에러를 던진다.
  function connectWith(
    auth: Record<string, unknown>,
    transports: ManagerOptions['transports'] = ['websocket'],
  ): Promise<Socket> {
    const socket = connect(url, { transports, auth, reconnection: false });
    client = socket;
    return new Promise((resolve, reject) => {
      socket.on('connect', () => resolve(socket));
      socket.on('connect_error', reject);
    });
  }

  async function connectAsUser() {
    return connectWith({ token: await tokenProvider.signAccessToken(USER_ID) });
  }

  it('올바른 토큰이면 연결되고 socket.data 에 사용자 id 가 들어간다', async () => {
    const token = await tokenProvider.signAccessToken(USER_ID);
    const socket = await connectWith({ token });

    expect(io.sockets.sockets.get(socket.id ?? '')?.data.userId).toBe(USER_ID);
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

  describe('room:join', () => {
    it('멤버면 방에 들어가고, 그 방으로 보낸 이벤트를 받는다', async () => {
      const socket = await connectAsUser();
      const received = new Promise((resolve) => {
        socket.on('test', resolve);
      });

      expect(await join(socket, { roomId: ROOM_ID })).toEqual({ ok: true });

      io.to(`room:${ROOM_ID}`).emit('test', '안녕');
      expect(await received).toBe('안녕');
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
});
