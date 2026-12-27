import type { MessageListResponse } from '@sumo-ai/shared';
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import { getAuthUserId } from '#middlewares';
import type { MessageService } from '#services';
import { messageListQuerySchema } from './message.dto.ts';
import { roomParamsSchema } from './room.dto.ts';

type Deps = {
  messageService: Pick<MessageService, 'list'>;
  requireAuth: RequestHandler;
};

// 메시지 HTTP API. controller.ts 에서 /rooms 에 붙는다. 보내기는 message-socket.controller.ts 가 한다.
export class MessageController {
  readonly router = Router();

  constructor({ messageService, requireAuth }: Deps) {
    // 지난 메시지 조회 (채팅방에 들어올 때, 위로 올려 더 볼 때, 재연결한 뒤)
    this.router.get(
      '/:roomId/messages',
      requireAuth,
      asyncHandler(async (req, res) => {
        const { roomId } = roomParamsSchema.parse(req.params);
        const { before, limit } = messageListQuerySchema.parse(req.query);
        const body: MessageListResponse = await messageService.list(getAuthUserId(res), {
          roomId,
          beforeId: before,
          limit,
        });
        res.json(body);
      }),
    );
  }
}
