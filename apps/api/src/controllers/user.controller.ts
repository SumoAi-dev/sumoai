import type { AgreeConsentsResponse, UpdateProfileResponse } from '@sumo-ai/shared';
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import { getAuthUserId } from '#middlewares';
import type { SocketProvider } from '#providers';
import type { UserService } from '#services';
import { agreeConsentsSchema, updateProfileSchema } from './user.dto.ts';

type Deps = {
  userService: UserService;
  socketProvider: Pick<SocketProvider, 'disconnectUser'>;
  requireAuth: RequestHandler;
};

// /users 아래 경로. controller.ts 에서 /users 에 붙는다. 모두 로그인이 필요하다.
export class UserController {
  readonly router = Router();

  constructor({ userService, socketProvider, requireAuth }: Deps) {
    this.router.use(requireAuth);

    // 약관 동의 저장 (약관 동의 화면의 "동의하고 시작하기")
    this.router.post(
      '/me/consents',
      asyncHandler(async (req, res) => {
        const { consents } = agreeConsentsSchema.parse(req.body);
        const body: AgreeConsentsResponse = await userService.agreeConsents(
          getAuthUserId(res),
          consents,
        );
        res.json(body);
      }),
    );

    // 닉네임 수정 (프로필 수정 화면의 "저장하기")
    this.router.patch(
      '/me',
      asyncHandler(async (req, res) => {
        const { nickname } = updateProfileSchema.parse(req.body);
        const body: UpdateProfileResponse = await userService.updateNickname(
          getAuthUserId(res),
          nickname,
        );
        res.json(body);
      }),
    );

    // 회원 탈퇴 (내 정보 화면)
    this.router.delete(
      '/me',
      asyncHandler(async (_req, res) => {
        const userId = getAuthUserId(res);
        await userService.withdraw(userId);
        // 탈퇴가 저장된 뒤 끊는다. 채팅 중이던 기기도 더는 메시지를 받지 않는다.
        socketProvider.disconnectUser(userId);
        res.status(204).end();
      }),
    );
  }
}
