// Socket.IO 의 방 이름. DB 의 채팅방과 달리 서버 메모리에만 있는 소켓 묶음이다.
export function getSocketRoomName(roomId: number): string {
  return `room:${roomId}`;
}

// 한 사용자의 모든 소켓(폰 · 태블릿 …)을 묶은 방 이름. 연결되면 자동으로 들어간다.
// 그 사용자의 연결을 한꺼번에 끊을 때 쓴다.
export function getSocketUserRoomName(userId: string): string {
  return `user:${userId}`;
}
