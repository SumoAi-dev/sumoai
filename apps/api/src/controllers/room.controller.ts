import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import { getAuthUserId } from '#middlewares';
import type { SocketProvider } from '#providers';
import type { RoomService } from '#services';
import { roomParamsSchema } from './room.dto.ts';

type Deps = {
  roomService: Pick<RoomService, 'leave'>;
  socketProvider: Pick<SocketProvider, 'removeUserFromRoom'>;
  requireAuth: RequestHandler;
};

// 채팅방 HTTP API. controller.ts 에서 /rooms 에 붙는다.
export class RoomController {
  readonly router = Router();

  constructor({ roomService, socketProvider, requireAuth }: Deps) {
    // 방 나가기 (채팅방 정보 화면)
    this.router.delete(
      '/:roomId/members/me',
      requireAuth,
      asyncHandler(async (req, res) => {
        const { roomId } = roomParamsSchema.parse(req.params);
        const userId = getAuthUserId(res);
        await roomService.leave(userId, roomId);
        // 나가기가 저장된 뒤 뺀다. 이 사용자의 모든 기기가 이 방의 메시지를 더는 받지 않는다.
        socketProvider.removeUserFromRoom(userId, roomId);
        res.status(204).end();
      }),
    );
  }
}
