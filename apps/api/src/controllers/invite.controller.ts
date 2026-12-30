import type { InvitePreviewResponse } from '@sumo-ai/shared';
import { Router } from 'express';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import type { RoomService } from '#services';
import { inviteParamsSchema } from './invite.dto.ts';

type Deps = {
  roomService: Pick<RoomService, 'getInvitePreview'>;
};

// 초대 링크 HTTP API. controller.ts 에서 /invites 에 붙는다.
export class InviteController {
  readonly router = Router();

  constructor({ roomService }: Deps) {
    // 초대받은 방의 제목과 인원 (초대 화면). 로그인하기 전에도 보여 줘야 해서 requireAuth 를 붙이지 않는다.
    this.router.get(
      '/:inviteCode',
      asyncHandler(async (req, res) => {
        const { inviteCode } = inviteParamsSchema.parse(req.params);
        const body: InvitePreviewResponse = await roomService.getInvitePreview(inviteCode);
        res.json(body);
      }),
    );
  }
}
