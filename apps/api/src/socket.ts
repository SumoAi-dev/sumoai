import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type { Cradle } from '#common/di/container.ts';
import type { AppSocket, AppSocketServer } from '#common/types/socket.type.ts';
import { getSocketUserRoomName } from '#common/utils/socket-room.util.ts';

// setTimeout 이 받는 최댓값 (약 24.8일). 넘기면 기다리지 않고 바로 실행된다.
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

// 토큰이 만료되면 연결을 끊는다. 앱은 새 토큰을 받아 다시 연결한다.
function disconnectOnTokenExpiry(socket: AppSocket) {
  const remainingMs = socket.data.tokenExpiresAt.getTime() - Date.now();
  const timer = setTimeout(() => socket.disconnect(true), Math.min(remainingMs, MAX_TIMEOUT_MS));
  // 먼저 끊긴 소켓의 타이머가 남지 않게 지운다.
  socket.on('disconnect', () => clearTimeout(timer));
}

// 연결되는 파트
// 채팅용 소켓 서버. HTTP 서버에 붙여서 API 와 같은 포트를 쓴다.
export function createSocketServer(
  httpServer: HttpServer,
  {
    socketAuth,
    socketProvider,
    roomSocketController,
    messageSocketController,
  }: Pick<
    Cradle,
    'socketAuth' | 'socketProvider' | 'roomSocketController' | 'messageSocketController'
  >,
) {
  // 롱폴링 없이 웹소켓만 쓴다. 앱에서도 transports: ['websocket'] 으로 맞춰야 연결된다.
  const io: AppSocketServer = new Server(httpServer, { transports: ['websocket'] });
  socketProvider.attach(io);

  // 토큰 검사를 통과한 소켓만 아래 connection 으로 들어온다.
  io.use(socketAuth);

  io.on('connection', (socket) => {
    console.log(`[socket] 연결됨 ${socket.id} (사용자 ${socket.data.userId})`);

    void socket.join(getSocketUserRoomName(socket.data.userId));
    disconnectOnTokenExpiry(socket);

    roomSocketController.register(socket);
    messageSocketController.register(socket);

    socket.on('disconnect', (reason) => {
      console.log(`[socket] 연결 끊김 ${socket.id} (${reason})`);
    });
  });

  return io;
}
