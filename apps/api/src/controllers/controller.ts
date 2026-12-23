import { Router } from 'express';
import type { AiController } from './ai.controller.ts';
import type { AuthController } from './auth.controller.ts';
import type { HealthController } from './health.controller.ts';
import type { UserController } from './user.controller.ts';

type Deps = {
  healthController: HealthController;
  aiController: AiController;
  authController: AuthController;
  userController: UserController;
};

// 각 컨트롤러의 router 를 경로에 붙여 하나로 모은다. app.ts 는 이 router 하나만 연결한다.
export class Controller {
  readonly router = Router();

  constructor({ healthController, aiController, authController, userController }: Deps) {
    this.router.use('/health', healthController.router);
    this.router.use('/ai', aiController.router);
    this.router.use('/auth', authController.router);
    this.router.use('/users', userController.router);
  }
}
