// Socket.IO 의 방 이름. DB 의 채팅방과 달리 서버 메모리에만 있는 소켓 묶음이다.
export function getSocketRoomName(roomId: number): string {
  return `room:${roomId}`;
}
