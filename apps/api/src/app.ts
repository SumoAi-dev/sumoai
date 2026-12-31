import cors from 'cors';
import express from 'express';
import type { Cradle } from '#common/di/container.ts';
import { errorHandler } from '#middlewares';

// 개발 중에는 Expo 가 8081 이 차 있으면 8082 처럼 다른 포트로 뜬다. 그래서 개발 모드에서는 localhost 의 모든 포트를 허용한다.
const LOCALHOST_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;

export function allowedOrigins({
  webOrigin,
  isProduction,
}: Pick<Cradle['env'], 'webOrigin' | 'isProduction'>) {
  return isProduction ? webOrigin : [webOrigin, LOCALHOST_ORIGIN];
}

// 테스트에서 필요한 것만 넘길 수 있게 env · controller 만 받는다.
export function createApp({ env, controller }: Pick<Cradle, 'env' | 'controller'>) {
  const app = express();
  // 배포 서버는 로드밸런서 한 대 뒤에 있다. 로드밸런서가 적어 준 접속 주소를 req.ip 로 쓴다.
  // true 로 두면 접속자가 지어낸 주소까지 믿어서 횟수 제한을 피할 수 있다. 앞에 서버가 늘면 숫자도 맞춘다.
  if (env.isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(cors({ origin: allowedOrigins(env), credentials: true }));
  // 300개 · 2000자 대화가 기본 100KB 제한에 걸리지 않게 넉넉히 받는다.
  app.use(express.json({ limit: '4mb' }));

  app.use(controller.router);

  // 모든 라우트 뒤에 둔다. 라우트에서 던진 에러를 한 가지 모양으로 응답한다.
  app.use(errorHandler);

  return app;
}
