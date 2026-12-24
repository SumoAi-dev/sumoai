import type { DefaultEventsMap, Server } from 'socket.io';

// socket.data 에 담는 값. socket-auth.middleware.ts 가 토큰을 확인한 뒤 넣는다.
// 연결이 끊길 때까지 서버 메모리에만 있고, 앱으로는 보내지 않는다.
export type SocketData = {
  userId: string;
};

export type AppSocketServer = Server<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  SocketData
>;

export type SocketMiddleware = Parameters<AppSocketServer['use']>[0];
