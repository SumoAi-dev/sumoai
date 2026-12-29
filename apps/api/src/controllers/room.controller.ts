import type {
  CreateRoomResponse,
  RoomDetailResponse,
  RoomInviteResponse,
  RoomListResponse,
} from '@sumo-ai/shared';
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import { getAuthUserId } from '#middlewares';
import type { SocketProvider } from '#providers';
import type { RoomService } from '#services';
import { roomParamsSchema, roomReadSchema, roomTitleSchema } from './room.dto.ts';

type Deps = {
  roomService: Pick<RoomService, 'list' | 'get' | 'create' | 'getInvite' | 'markRead' | 'leave'>;
  socketProvider: Pick<SocketProvider, 'removeUserFromRoom'>;
  requireAuth: RequestHandler;
};

// 채팅방 HTTP API. controller.ts 에서 /rooms 에 붙는다.
export class RoomController {
  readonly router = Router();

  constructor({ roomService, socketProvider, requireAuth }: Deps) {
    // 내 채팅방 목록 (채팅방 목록 화면)
    this.router.get(
      '/',
      requireAuth,
      asyncHandler(async (_req, res) => {
        const body: RoomListResponse = await roomService.list(getAuthUserId(res));
        res.json(body);
      }),
    );

    // 방 정보와 멤버 (채팅방 정보 화면)
    this.router.get(
      '/:roomId',
      requireAuth,
      asyncHandler(async (req, res) => {
        const { roomId } = roomParamsSchema.parse(req.params);
        const body: RoomDetailResponse = await roomService.get(getAuthUserId(res), roomId);
        res.json(body);
      }),
    );

    // 어디까지 읽었는지 저장 (채팅방 화면)
    this.router.put(
      '/:roomId/read',
      requireAuth,
      asyncHandler(async (req, res) => {
        const { roomId } = roomParamsSchema.parse(req.params);
        const { messageId } = roomReadSchema.parse(req.body);
        await roomService.markRead(getAuthUserId(res), roomId, messageId);
        res.status(204).end();
      }),
    );

    // 방 생성
    this.router.post(
      '/',
      requireAuth,
      asyncHandler(async (req, res) => {
        const { title } = roomTitleSchema.parse(req.body);
        const body: CreateRoomResponse = await roomService.create(getAuthUserId(res), title);
        res.status(201).json(body);
      }),
    );

    // 초대 코드 받기. 만료됐으면 새 코드를 준다 (새 채팅방 · 채팅방 정보 화면)
    this.router.post(
      '/:roomId/invite',
      requireAuth,
      asyncHandler(async (req, res) => {
        const { roomId } = roomParamsSchema.parse(req.params);
        const body: RoomInviteResponse = await roomService.getInvite(getAuthUserId(res), roomId);
        res.json(body);
      }),
    );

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
