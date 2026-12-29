import type { RoomListResponse, RoomSummary } from '@sumo-ai/shared';

const isNewerThan = ({ lastMessage }: RoomSummary, messageId: string) =>
  lastMessage !== null && Number(lastMessage.id) > Number(messageId);

// savedMessageId 까지 읽은 방의 안 읽은 개수를 0 으로 바꾼다. 더 새로운 메시지가 있으면 그대로 둔다.
export function clearUnreadCount(
  { rooms }: RoomListResponse,
  roomId: string,
  savedMessageId: string,
): RoomListResponse {
  return {
    rooms: rooms.map((room) =>
      room.id === roomId && !isNewerThan(room, savedMessageId) ? { ...room, unreadCount: 0 } : room,
    ),
  };
}
