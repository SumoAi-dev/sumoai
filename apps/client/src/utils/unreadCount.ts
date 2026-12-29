import type { RoomListResponse, RoomSummary } from '@sumo-ai/shared';

const isNewerThan = ({ lastMessage }: RoomSummary, messageId: string) =>
  lastMessage !== null && Number(lastMessage.id) > Number(messageId);

// 목록이 savedMessageId 보다 새로운 메시지를 알고 있는지. 그러면 아직 안 읽은 메시지가 있을 수 있다.
export function hasMessageAfter(
  { rooms }: RoomListResponse,
  roomId: string,
  savedMessageId: string,
): boolean {
  return rooms.some((room) => room.id === roomId && isNewerThan(room, savedMessageId));
}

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
