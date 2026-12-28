import { createServer } from 'node:http';
import { createApp } from './app.ts';
import { createSocketServer } from './socket.ts';
import { createContainer } from '#common/di/container.ts';

const cradle = createContainer();
const { env } = cradle;

const server = createServer(createApp(cradle));
createSocketServer(server, cradle);

// 종료(Ctrl+C, docker stop)는 Node 기본 동작에 맡긴다. 도커에서는 compose 의 init: true 가 신호를 전달한다.
server.listen(env.port, '0.0.0.0', () => {
  console.log(`[api] http://localhost:${env.port}`);
});
