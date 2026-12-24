import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';

// 채팅용 소켓 서버. HTTP 서버에 붙여서 API 와 같은 포트를 쓴다.
export function createSocketServer(httpServer: HttpServer) {
  // 롱폴링 없이 웹소켓만 쓴다. 앱에서도 transports: ['websocket'] 으로 맞춰야 연결된다.
  const io = new Server(httpServer, { transports: ['websocket'] });

  // TODO: 토큰 검사가 아직 없어서 누구나 연결할 수 있다. 방 · 메시지 기능보다 먼저 넣는다.
  io.on('connection', (socket) => {
    console.log(`[socket] 연결됨 ${socket.id}`);

    socket.on('disconnect', (reason) => {
      console.log(`[socket] 연결 끊김 ${socket.id} (${reason})`);
    });
  });

  return io;
}
