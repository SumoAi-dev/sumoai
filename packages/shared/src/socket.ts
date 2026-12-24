import type { ApiErrorResponse } from './http.ts';

// client 와 api 가 같이 쓰는 소켓 이벤트 타입.

// 서버가 ack 로 돌려주는 결과. 실패하면 HTTP 와 같은 모양의 error 가 온다.
export type SocketAck = { ok: true } | ({ ok: false } & ApiErrorResponse);

export type RoomJoinRequest = {
  roomId: string;
};

// 앱 → 서버
export type ClientToServerEvents = {
  // 채팅방의 실시간 메시지를 받기 시작한다. 재연결하면 다시 보내야 한다.
  'room:join': (request: RoomJoinRequest, ack: (result: SocketAck) => void) => void;
};
