import { once } from 'node:events';
import { createServer } from 'node:http';
import { io as connect, type ManagerOptions, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSocketServer } from './socket.ts';
import { env } from '#common/config/env.ts';
import { createSocketAuth } from '#middlewares';
import { TokenProvider } from '#providers';

const USER_ID = '7';

describe('createSocketServer', () => {
  const tokenProvider = new TokenProvider({ env });
  let io: ReturnType<typeof createSocketServer>;
  let client: Socket | undefined;
  let url: string;

  beforeEach(async () => {
    const server = createServer();
    io = createSocketServer(server, { socketAuth: createSocketAuth({ tokenProvider }) });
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
});
