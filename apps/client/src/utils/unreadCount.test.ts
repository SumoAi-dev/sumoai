import type { RoomListResponse, RoomSummary } from '@sumo-ai/shared';
import { describe, expect, it } from 'vitest';
import { clearUnreadCount, hasMessageAfter } from './unreadCount';

const createRoom = (id: string, lastMessageId: string): RoomSummary => ({
  id,
  title: `방 ${id}`,
  lastMessage: {
    id: lastMessageId,
    clientMessageId: null,
    roomId: id,
    senderType: 'user',
    sender: null,
    type: 'text',
    content: '',
    createdAt: '2026-12-29T00:00:00.000Z',
  },
  unreadCount: 1,
  createdAt: '2026-12-01T00:00:00.000Z',
});
// 자릿수가 다른 id 도 숫자로 비교하는지 함께 확인한다
const LIST: RoomListResponse = { rooms: [createRoom('1', '10'), createRoom('2', '20')] };
const toCounts = ({ rooms }: RoomListResponse) => rooms.map((room) => room.unreadCount);

describe('안 읽은 개수 지우기', () => {
  it('마지막 메시지까지 읽었으면 그 방만 0 으로 바꾼다', () => {
    expect(hasMessageAfter(LIST, '1', '10')).toBe(false);
    expect(toCounts(clearUnreadCount(LIST, '1', '10'))).toEqual([0, 1]);
  });

  it('읽은 것보다 새로운 메시지가 있으면 그대로 둔다', () => {
    expect(hasMessageAfter(LIST, '1', '9')).toBe(true);
    expect(toCounts(clearUnreadCount(LIST, '1', '9'))).toEqual([1, 1]);
  });
});
