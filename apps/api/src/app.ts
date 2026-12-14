import cors from 'cors';
import express from 'express';
import type { Cradle } from '#common/di/container.ts';

export function createApp({ env, controller }: Cradle) {
  const app = express();

  app.use(cors({ origin: env.webOrigin, credentials: true }));
  app.use(express.json());

  app.use(controller.router);

  return app;
}
