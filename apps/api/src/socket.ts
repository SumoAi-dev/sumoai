import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { Cradle } from '#common/di/container.ts';
import type { AppSocketServer } from '#common/types/socket.type.ts';

// 연결되는 파트
// 채팅용 소켓 서버. HTTP 서버에 붙여서 API 와 같은 포트를 쓴다.
export function createSocketServer(
  httpServer: HttpServer,
  {
    socketAuth,
    roomSocketController,
    messageSocketController,
  }: Pick<Cradle, 'socketAuth' | 'roomSocketController' | 'messageSocketController'>,
) {
  // 롱폴링 없이 웹소켓만 쓴다. 앱에서도 transports: ['websocket'] 으로 맞춰야 연결된다.
  const io: AppSocketServer = new Server(httpServer, { transports: ['websocket'] });

  // 토큰 검사를 통과한 소켓만 아래 connection 으로 들어온다.
  io.use(socketAuth);

  io.on('connection', (socket) => {
    console.log(`[socket] 연결됨 ${socket.id} (사용자 ${socket.data.userId})`);

    roomSocketController.register(socket);
    messageSocketController.register(socket);

    socket.on('disconnect', (reason) => {
      console.log(`[socket] 연결 끊김 ${socket.id} (${reason})`);
    });
  });

  return io;
}
