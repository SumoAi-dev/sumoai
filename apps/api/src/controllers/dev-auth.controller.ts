import type { DevUsersResponse, GoogleLoginResponse } from '@sumo-ai/shared';
import { Router } from 'express';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import type { AuthService } from '#services';
import { devLoginSchema } from './auth.dto.ts';

type Deps = {
  authService: AuthService;
};

// 개발용 로그인 경로. controller.ts 가 DEV_LOGIN_ENABLED=true 일 때만 /auth 에 붙인다.
// 꺼져 있으면 이 경로들은 아예 없다 (404).
export class DevAuthController {
  readonly router = Router();

  constructor({ authService }: Deps) {
    // 개발용 로그인으로 고를 수 있는 사용자 목록 (시드의 재영 · 민지 · 수환 · 지우 …)
    this.router.get(
      '/dev-users',
      asyncHandler(async (_req, res) => {
        const body: DevUsersResponse = await authService.listDevUsers();
        res.json(body);
      }),
    );

    // 구글 확인 없이 그 사용자로 로그인. 응답은 POST /auth/google 과 같다.
    this.router.post(
      '/dev-login',
      asyncHandler(async (req, res) => {
        const { userId } = devLoginSchema.parse(req.body);
        const body: GoogleLoginResponse = await authService.loginAsDevUser(userId);
        res.json(body);
      }),
    );
  }
}
