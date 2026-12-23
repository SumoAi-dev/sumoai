import cors from 'cors';
import express from 'express';
import type { Cradle } from '#common/di/container.ts';
import { errorHandler } from '#middlewares';

// 테스트에서 필요한 것만 넘길 수 있게 env · controller 만 받는다.
export function createApp({ env, controller }: Pick<Cradle, 'env' | 'controller'>) {
  const app = express();

  app.use(cors({ origin: env.webOrigin, credentials: true }));
  app.use(express.json());

  app.use(controller.router);

  // 모든 라우트 뒤에 둔다. 라우트에서 던진 에러를 한 가지 모양으로 응답한다.
  app.use(errorHandler);

  return app;
}
