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

  it('다시 조회한 범위보다 오래된 소켓 메시지는 빼고, 그 앞을 조회하면 빠짐없이 보여 준다', () => {
    const live = [101].map(createMessage);
    const latestPage = [105, 104, 103].map(createMessage);
    const olderPage = [102, 101, 100].map(createMessage);
    const toIds = (fetched: ChatMessage[]) =>
      mergeMessages(fetched, live).map((message) => message.id);

    expect(toIds(latestPage)).toEqual(['105', '104', '103']);
    expect(toIds([...latestPage, ...olderPage])).toEqual([
      '105',
      '104',
      '103',
      '102',
      '101',
      '100',
    ]);
  });

  it('조회한 메시지가 없으면 소켓으로 받은 것을 모두 보여 준다', () => {
    const live = [2, 1].map(createMessage);

    expect(mergeMessages([], live).map((message) => message.id)).toEqual(['2', '1']);
  });
});
