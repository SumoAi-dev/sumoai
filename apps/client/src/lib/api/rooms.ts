import {
  MESSAGE_PAGE_MAX_LIMIT,
  type CreateRoomResponse,
  type MessageListResponse,
  type RoomDetailResponse,
  type RoomInviteResponse,
  type RoomListResponse,
} from '@sumo-ai/shared';
import { apiRequest } from './client';

// 내가 들어가 있는 채팅방 목록. 최근에 대화한 방이 맨 앞이다.
export const getRooms = (accessToken: string | null) =>
  apiRequest<RoomListResponse>('/rooms', { accessToken });

// 방 제목 · 멤버
export const getRoom = (roomId: string, accessToken: string | null) =>
  apiRequest<RoomDetailResponse>(`/rooms/${encodeURIComponent(roomId)}`, { accessToken });

// 지난 메시지. before 를 넘기면 그 메시지보다 오래된 것을 준다. 최신 메시지가 맨 앞이다.
export const getMessages = (roomId: string, before: string | null, accessToken: string | null) => {
  // 화면과 AI 가 같이 쓴다. 적게 받으면 잡담이 많을 때 AI 가 읽을 메시지가 빠져서 최대한 받는다.
  const cursor = before === null ? '' : `&before=${encodeURIComponent(before)}`;
  return apiRequest<MessageListResponse>(
    `/rooms/${encodeURIComponent(roomId)}/messages?limit=${MESSAGE_PAGE_MAX_LIMIT}${cursor}`,
    { accessToken },
  );
};

// messageId 까지 읽었다고 저장한다
export const putRoomRead = (roomId: string, messageId: string, accessToken: string | null) =>
  apiRequest<void>(`/rooms/${encodeURIComponent(roomId)}/read`, {
    method: 'PUT',
    body: { messageId },
    accessToken,
  });

// 방 생성하기
export const postRoom = (title: string, accessToken: string | null) =>
  apiRequest<CreateRoomResponse>(`/rooms`, {
    method: 'POST',
    body: {
      title,
    },
    accessToken,
  });

// 방 초대코드 생성
export const postRoomInvite = (roomId: string, accessToken: string | null) =>
  apiRequest<RoomInviteResponse>(`/rooms/${encodeURIComponent(roomId)}/invite`, {
    method: 'POST',
    accessToken,
  });

// 방에서 나간다
export const leaveRoom = (roomId: string, accessToken: string | null) =>
  apiRequest<void>(`/rooms/${encodeURIComponent(roomId)}/members/me`, {
    method: 'DELETE',
    accessToken,
  });
