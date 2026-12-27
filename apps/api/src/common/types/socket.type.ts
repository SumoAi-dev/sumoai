import type { ClientToServerEvents, ServerToClientEvents } from '@sumo-ai/shared';
import type { DefaultEventsMap, Server, Socket } from 'socket.io';

// socket.data 에 담는 값. socket-auth.middleware.ts 가 토큰을 확인한 뒤 넣는다.
// 연결이 끊길 때까지 서버 메모리에만 있고, 앱으로는 보내지 않는다.
export type SocketData = {
  userId: string;
  // 연결할 때 쓴 액세스 토큰이 만료되는 시각. 이때 서버가 연결을 끊는다.
  tokenExpiresAt: Date;
};

export type AppSocketServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  DefaultEventsMap,
  SocketData
>;

export type AppSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  DefaultEventsMap,
  SocketData
>;

export type SocketMiddleware = Parameters<AppSocketServer['use']>[0];
