import type { ApiErrorResponse } from './http.ts';

// client 와 api 가 같이 쓰는 소켓 이벤트 타입.

// 서버가 ack 로 돌려주는 결과. 실패하면 HTTP 와 같은 모양의 error 가 온다.
// 돌려줄 값이 있으면 SocketAck<{ message: ChatMessage }> 처럼 적는다.
export type SocketAck<T extends object = object> =
  ({ ok: true } & T) | ({ ok: false } & ApiErrorResponse);

export type RoomJoinRequest = {
  roomId: string;
};

// 메시지 한 개의 최대 글자 수. 앱(입력칸)과 서버(저장할 때)가 같이 쓴다.
export const MESSAGE_MAX_LENGTH = 2000;

export type ChatMessage = {
  // DB 의 bigint id 를 문자열로 보낸다. 나중에 저장된 메시지일수록 크다.
  id: string;
  // 보낸 앱이 붙인 UUID. 앱이 보내는 중인 메시지와 같은 것인지 확인할 때 쓴다. ai · system 이 보냈으면 null
  clientMessageId: string | null;
  roomId: string;
  senderType: 'user' | 'ai' | 'system';
  // ai · system 이 보낸 메시지면 null
  sender: {
    id: string;
    // 탈퇴한 사용자면 null
    nickname: string | null;
    photoUrl: string | null;
  } | null;
  // text, vote, confirm, system 등 카드 종류
  type: string;
  content: string | null;
  // ISO 8601 (예: "2026-12-24T03:00:00.000Z")
  createdAt: string;
};

export type MessageSendRequest = {
  roomId: string;
  content: string;
  // 앱이 메시지마다 새로 만드는 UUID. ack 를 못 받아 다시 보낼 때는 같은 값을 쓴다.
  // 그러면 서버가 두 번 저장하지 않고, 이미 저장한 메시지를 돌려준다.
  clientMessageId: string;
};

// 앱 → 서버
export type ClientToServerEvents = {
  // 채팅방의 실시간 메시지를 받기 시작한다. 재연결하면 다시 보내야 한다.
  'room:join': (request: RoomJoinRequest, ack: (result: SocketAck) => void) => void;
  // 메시지를 보낸다. 저장된 메시지가 ack 로 온다.
  'message:send': (
    request: MessageSendRequest,
    ack: (result: SocketAck<{ message: ChatMessage }>) => void,
  ) => void;
};

// 서버 → 앱
export type ServerToClientEvents = {
  // 입장한 방에 새 메시지가 저장됐다. 보낸 소켓에는 오지 않는다 (ack 로 받으므로).
  'message:new': (message: ChatMessage) => void;
};
