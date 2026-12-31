import { Router } from 'express';
import type { AdminController } from './admin.controller.ts';
import type { AiController } from './ai.controller.ts';
import type { AppLinkController } from './app-link.controller.ts';
import type { Env } from '#common/config/env.ts';
import type { AuthController } from './auth.controller.ts';
import type { DevAuthController } from './dev-auth.controller.ts';
import type { HealthController } from './health.controller.ts';
import type { InviteController } from './invite.controller.ts';
import type { MessageController } from './message.controller.ts';
import type { RoomController } from './room.controller.ts';
import type { ReportController } from './report.controller.ts';
import type { UserController } from './user.controller.ts';
import type { VoteController } from './vote.controller.ts';

type Deps = {
  env: Pick<Env, 'devLoginEnabled'>;
  healthController: HealthController;
  appLinkController: AppLinkController;
  aiController: AiController;
  authController: AuthController;
  userController: UserController;
  roomController: RoomController;
  inviteController: InviteController;
  messageController: MessageController;
  reportController: ReportController;
  devAuthController: DevAuthController;
  voteController: VoteController;
  adminController: AdminController;
};

// 각 컨트롤러의 router 를 경로에 붙여 하나로 모은다. app.ts 는 이 router 하나만 연결한다.
export class Controller {
  readonly router = Router();

  constructor({
    env,
    healthController,
    appLinkController,
    aiController,
    authController,
    userController,
    roomController,
    inviteController,
    messageController,
    reportController,
    devAuthController,
    voteController,
    adminController,
  }: Deps) {
    this.router.use('/health', healthController.router);
    // /invite/:inviteCode 와 /.well-known/assetlinks.json 을 가져서 맨 앞(/)에 붙인다.
    this.router.use(appLinkController.router);
    this.router.use('/ai', aiController.router);
    this.router.use('/auth', authController.router);
    // 개발용 로그인은 DEV_LOGIN_ENABLED=true 일 때만 붙인다. 꺼져 있으면 경로가 없어서 404.
    if (env.devLoginEnabled) {
      this.router.use('/auth', devAuthController.router);
    }
    this.router.use('/users', userController.router);
    // /rooms/:roomId/votes 와 /votes/:voteId 를 모두 가져서 맨 앞(/)에 붙인다.
    this.router.use(voteController.router);
    this.router.use('/rooms', roomController.router);
    this.router.use('/rooms', messageController.router);
    this.router.use('/invites', inviteController.router);
    this.router.use('/reports', reportController.router);
    this.router.use('/admin/reports', reportController.adminRouter);
    this.router.use('/admin', adminController.router);
  }
}
