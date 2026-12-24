import { once } from 'node:events';
import { createServer } from 'node:http';
import { io as connect, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createSocketServer } from './socket.ts';

describe('createSocketServer', () => {
  let io: ReturnType<typeof createSocketServer>;
  let client: Socket;
  let url: string;

  beforeEach(async () => {
    const server = createServer();
    io = createSocketServer(server);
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
    client.disconnect();
    await io.close();
  });

  it('웹소켓으로 연결된다', async () => {
    client = connect(url, { transports: ['websocket'], reconnection: false });
    await new Promise<void>((resolve, reject) => {
      client.on('connect', resolve);
      client.on('connect_error', reject);
    });

    expect(client.connected).toBe(true);
    expect(io.sockets.sockets.has(client.id ?? '')).toBe(true);
  });

  it('롱폴링 연결은 받지 않는다', async () => {
    client = connect(url, { transports: ['polling'], reconnection: false });
    const error = await new Promise<Error>((resolve, reject) => {
      client.on('connect_error', resolve);
      client.on('connect', () => reject(new Error('롱폴링으로 연결되었다')));
    });

    expect(error).toBeInstanceOf(Error);
    expect(client.connected).toBe(false);
  });
});
