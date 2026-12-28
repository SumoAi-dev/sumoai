import type { RoomListResponse } from '@sumo-ai/shared';
import { apiRequest } from './client';

// 내가 들어가 있는 채팅방 목록. 최근에 대화한 방이 맨 앞이다.
export const getRooms = (accessToken: string | null) =>
  apiRequest<RoomListResponse>('/rooms', { accessToken });
