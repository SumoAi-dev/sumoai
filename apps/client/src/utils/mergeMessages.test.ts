import type { ChatMessage } from '@sumo-ai/shared';
import { describe, expect, it } from 'vitest';
import { mergeMessages } from './mergeMessages';

const createMessage = (id: number): ChatMessage => ({
  id: id.toString(),
  clientMessageId: null,
  roomId: '1',
  senderType: 'user',
  sender: null,
  type: 'text',
  content: '',
  createdAt: '2026-12-28T00:00:00.000Z',
});

describe('mergeMessages', () => {
  it('겹치는 메시지는 한 번만 남기고 최신을 맨 앞에 둔다', () => {
    const fetched = [10, 9, 8].map(createMessage);
    const live = [9, 11, 100].map(createMessage);

    expect(mergeMessages(fetched, live).map((message) => message.id)).toEqual([
      '100',
      '11',
      '10',
      '9',
      '8',
    ]);
  });
});
