import type { AppSocket } from '#common/types/socket.type.ts';
import { socketHandler } from '#common/utils/socket-handler.util.ts';
import { getSocketRoomName } from '#common/utils/socket-room.util.ts';
import type { RoomService } from '#services';
import { roomJoinSchema } from './room.dto.ts';

type Deps = {
  roomService: RoomService;
};

// 채팅방 소켓 이벤트. socket.ts 에서 연결된 소켓마다 register 를 부른다.
export class RoomSocketController {
  private readonly roomService: RoomService;

  constructor({ roomService }: Deps) {
    this.roomService = roomService;
  }

  // 이벤트마다 동작할 함수 지정
  register(socket: AppSocket) {
    socket.on(
      'room:join',
      socketHandler(async (payload) => {
        const { roomId } = roomJoinSchema.parse(payload);
        await this.roomService.assertMember(socket.data.userId, roomId);

        // 확인하는 사이 연결이 끊겼으면 넣지 않는다. 끊긴 소켓이 방 목록에 남는다.
        if (socket.connected) {
          await socket.join(getSocketRoomName(roomId));
        }
      }),
    );
  }
}
