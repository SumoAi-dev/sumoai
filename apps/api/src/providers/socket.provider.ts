import type { AppSocketServer } from '#common/types/socket.type.ts';
import { getSocketRoomName, getSocketUserRoomName } from '#common/utils/socket-room.util.ts';

// 이미 연결된 소켓을 서버가 끊거나 방에서 뺄 때 쓴다. HTTP 컨트롤러에서도 부를 수 있다.
export class SocketProvider {
  private io: AppSocketServer | undefined;

  // 소켓 서버가 만들어지면 socket.ts 가 한 번 부른다. 그 전에는 연결된 소켓이 없으므로 아래 함수는 아무 일도 하지 않는다.
  attach(io: AppSocketServer): void {
    this.io = io;
  }

  // 이 사용자의 모든 기기의 연결을 끊는다. 예: 탈퇴
  disconnectUser(userId: string): void {
    this.io?.in(getSocketUserRoomName(userId)).disconnectSockets(true);
  }

  // 이 사용자의 모든 기기를 채팅방 하나에서만 뺀다. 연결은 유지된다. 예: 방 나가기
  removeUserFromRoom(userId: string, roomId: number): void {
    this.io?.in(getSocketUserRoomName(userId)).socketsLeave(getSocketRoomName(roomId));
  }
}
