import { createServer } from 'node:http';
import { createApp } from './app.ts';
import { createSocketServer } from './socket.ts';
import { createContainer } from '#common/di/container.ts';
import { startIntervalTask } from '#common/utils/interval-task.util.ts';

// 마감 시각이 지난 투표를 마감하고 채팅방에 결과를 올리는 간격
const VOTE_CLOSE_INTERVAL_MS = 60_000;

const cradle = createContainer();
const { env } = cradle;

const server = createServer(createApp(cradle));
createSocketServer(server, cradle);

// 종료(Ctrl+C, docker stop)는 Node 기본 동작에 맡긴다. 도커에서는 compose 의 init: true 가 신호를 전달한다.
server.listen(env.port, '0.0.0.0', () => {
  console.log(`[api] http://localhost:${env.port}`);
});

// 투표 마감 스케줄러. 서버가 켜져 있는 동안 1분마다 돈다 (테스트 앱에서는 켜지 않는다).
const stopVoteClose = startIntervalTask(
  'vote-close',
  async () => {
    const closedCount = await cradle.voteService.closeExpiredVotes();
    if (closedCount > 0) {
      console.log(`[vote-close] 투표 ${closedCount}개 마감`);
    }
  },
  VOTE_CLOSE_INTERVAL_MS,
);
server.on('close', stopVoteClose);
