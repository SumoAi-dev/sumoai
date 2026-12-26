import type { AppSocket } from '#common/types/socket.type.ts';
import { socketHandler } from '#common/utils/socket-handler.util.ts';
import { getSocketRoomName } from '#common/utils/socket-room.util.ts';
import type { MessageService } from '#services';
import { messageSendSchema } from './message.dto.ts';

type Deps = {
  messageService: Pick<MessageService, 'send'>;
};

// 메시지 소켓 이벤트. socket.ts 에서 연결된 소켓마다 register 를 부른다.
export class MessageSocketController {
  private readonly messageService: Deps['messageService'];

  constructor({ messageService }: Deps) {
    this.messageService = messageService;
  }

  register(socket: AppSocket) {
    socket.on(
      'message:send',
      socketHandler(async (payload) => {
        const input = messageSendSchema.parse(payload);
        const { message, isNew } = await this.messageService.send(socket.data.userId, input);

        // 저장이 끝난 뒤에 보낸다. 다시 보낸 메시지는 이미 전달했으므로 또 알리지 않는다.
        // socket.to 는 보낸 소켓만 빼고 보낸다. 보낸 사람은 아래 ack 로 받는다.
        if (isNew) {
          socket.to(getSocketRoomName(input.roomId)).emit('message:new', message);
        }
        return { message };
      }),
    );
  }
}
