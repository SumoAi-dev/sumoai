// 채팅방 조회 API 의 응답 타입. client 와 api 가 같이 쓴다.
import type { ChatMessage } from './socket.ts';

// 채팅방 목록의 한 줄
export type RoomSummary = {
  id: string;
  title: string;
  // 아직 메시지가 없으면 null
  lastMessage: ChatMessage | null;
  // 다른 사람과 AI 가 보낸 메시지 중 아직 읽지 않은 개수
  unreadCount: number;
  createdAt: string;
};

// GET /rooms. 최근에 대화한 방이 맨 앞이다.
export type RoomListResponse = {
  rooms: RoomSummary[];
};

export type RoomMember = {
  id: string;
  nickname: string | null;
  photoUrl: string | null;
};

// GET /rooms/:roomId
export type RoomDetailResponse = {
  id: string;
  title: string;
  createdAt: string;
  // 지금 방에 있는 멤버. 먼저 들어온 사람이 앞이다.
  members: RoomMember[];
};

// PUT /rooms/:roomId/read. 이 메시지까지 읽었다고 저장한다.
export type RoomReadRequest = {
  messageId: string;
};

// POST : /rooms
export type CreateRoomRequest = {
  title: string;
};

export type CreateRoomResponse = {
  id: string;
  title: string;
};

// POST : /rooms/:roomId/invite
export type RoomInviteResponse = {
  inviteCode: string;
  inviteExpiresAt: string;
};

// GET /invites/:inviteCode. 로그인하지 않은 사람도 보므로 멤버가 누구인지는 넣지 않는다.
export type InvitePreviewResponse = {
  title: string;
  memberCount: number;
};

// POST /invites/:inviteCode/join. 이미 멤버여도 같은 모양으로 답한다.
export type JoinRoomResponse = {
  roomId: string;
};
