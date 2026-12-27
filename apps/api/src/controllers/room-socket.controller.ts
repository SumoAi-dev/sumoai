import type { AppSocket } from '#common/types/socket.type.ts';
import { socketHandler } from '#common/utils/socket-handler.util.ts';
import { getSocketRoomName } from '#common/utils/socket-room.util.ts';
import type { RoomService } from '#services';
import { roomJoinSchema } from './room.dto.ts';

type Deps = {
  roomService: Pick<RoomService, 'assertMember'>;
};

// 채팅방 소켓 이벤트. socket.ts 에서 연결된 소켓마다 register 를 부른다.
export class RoomSocketController {
  private readonly roomService: Deps['roomService'];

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
          await this.leaveIfNotMember(socket, roomId);
        }
      }),
    );
  }

  // 처음 확인한 뒤 입장하기 직전에 방을 나갔을 수 있어서, 입장한 뒤 한 번 더 확인한다.
  // 이 뒤에 나가면 room.controller.ts 가 소켓을 방에서 뺀다.
  private async leaveIfNotMember(socket: AppSocket, roomId: number) {
    try {
      await this.roomService.assertMember(socket.data.userId, roomId);
    } catch (error) {
      await socket.leave(getSocketRoomName(roomId));
      throw error;
    }
  }
}
