import { toAiRequestMessages, type ChatMessage } from '@sumo-ai/shared';
import { describe, expect, it } from 'vitest';
import type { PendingMessage } from '@/hooks/useRoomChat';
import { shouldAutoCallAi } from '@/lib/shouldAutoCallAi';
import {
  toAiChatLog,
  toChatRoomMessages,
  toPendingRows,
  toRecentAiChatLog,
} from './chatRoomMessage';

const NOW = new Date(2026, 11, 28, 15, 0, 0);
const ME = '1';
const MINJI = { id: '2', nickname: '민지', photoUrl: null };

function createMessage(id: number, date: Date, input: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: id.toString(),
    clientMessageId: null,
    roomId: '1',
    senderType: 'user',
    sender: MINJI,
    type: 'text',
    content: `메시지 ${id}`,
    createdAt: date.toISOString(),
    ...input,
  };
}

const today = (hour: number, minute = 0) => new Date(2026, 11, 28, hour, minute);
const convert = (messages: ChatMessage[], hasOlder = true) =>
  toChatRoomMessages(messages, { myUserId: ME, now: NOW, hasOlder });

describe('toChatRoomMessages', () => {
  it('보낸 사람에 따라 다른 사람 · 나 · AI · 시스템으로 나눈다', () => {
    const rows = convert([
      createMessage(4, today(9, 5), { senderType: 'system', sender: null }),
      createMessage(3, today(9, 4), { senderType: 'ai', sender: null }),
      createMessage(2, today(9, 3), { sender: { ...MINJI, id: ME } }),
      createMessage(1, today(9, 2)),
    ]);

    expect(rows).toEqual([
      { id: '4', type: 'notice', text: '메시지 4' },
      { id: '3', type: 'ai', time: '09:04', text: '메시지 3', actionLabel: 'AI 진행 상황 보기' },
      { id: '2', type: 'mine', text: '메시지 2' },
      { id: '1', type: 'member', author: '민지', time: '09:02', text: '메시지 1' },
    ]);
  });

  it('탈퇴한 사람은 알 수 없음, 투표는 제목을 글자로 보여 준다', () => {
    const rows = convert([
      createMessage(1, today(9), {
        sender: { ...MINJI, nickname: null },
        type: 'vote',
        content: '날짜 투표',
      }),
    ]);

    expect(rows[0]).toMatchObject({ author: '알 수 없음', text: '[투표] 날짜 투표' });
  });

  it('그날 첫 메시지 뒤에 날짜 줄을 넣는다', () => {
    const rows = convert(
      [
        createMessage(5, today(10)),
        createMessage(4, today(0)),
        createMessage(3, new Date(2026, 11, 27, 23, 59)),
        createMessage(2, new Date(2026, 11, 13, 9)),
        createMessage(1, new Date(2025, 11, 13, 9)),
      ],
      false,
    );

    expect(rows.map((row) => (row.type === 'notice' ? row.text : row.id))).toEqual([
      '5',
      '4',
      '오늘',
      '3',
      '어제',
      '2',
      '12월 13일',
      '1',
      '2025년 12월 13일',
    ]);
  });

  it('더 오래된 메시지가 남아 있으면 맨 끝에는 날짜를 넣지 않는다', () => {
    expect(convert([createMessage(1, today(9))], true)).toHaveLength(1);
    expect(convert([createMessage(1, today(9))], false)).toHaveLength(2);
  });
});

describe('toAiChatLog', () => {
  it('내 메시지는 나로 하고 날짜 · 시스템 줄은 뺀다', () => {
    const rows = convert(
      [
        createMessage(2, today(9), { sender: { ...MINJI, id: ME } }),
        createMessage(1, today(8), { senderType: 'system', sender: null }),
      ],
      false,
    );

    expect(toAiChatLog(rows)).toEqual([{ id: '2', author: '나', text: '메시지 2' }]);
  });
});

describe('toRecentAiChatLog', () => {
  it('의미 있는 메시지 9개 + 잡담 25개 + 1개면 AI 를 부르고 10개가 모두 들어간다', () => {
    const saved = Array.from({ length: 35 }, (_, index) => {
      const isNoise = index >= 9 && index < 34;
      return createMessage(index + 1, today(9), isNoise ? { content: 'ㅋㅋ' } : {});
    }).toReversed();

    const chatLog = toRecentAiChatLog(saved, ME);

    expect(shouldAutoCallAi(chatLog, {})).toBe(true);
    expect(toAiRequestMessages(chatLog).map((message) => message.id)).toEqual([
      ...Array.from({ length: 9 }, (_, index) => String(index + 1)),
      '35',
    ]);
  });
});

const createPending = (clientMessageId: string, status: PendingMessage['status']) => ({
  roomId: '1',
  content: clientMessageId,
  clientMessageId,
  status,
});

describe('toPendingRows', () => {
  it('아직 저장되지 않은 메시지를 상태와 함께 보여 준다', () => {
    const saved = [createMessage(1, today(9))];

    expect(
      toPendingRows([createPending('b', 'sending'), createPending('a', 'failed')], saved),
    ).toEqual([
      { id: 'b', type: 'mine', text: 'b', status: 'sending' },
      { id: 'a', type: 'mine', text: 'a', status: 'failed' },
    ]);
  });

  it('저장됐는데 답만 못 받은 메시지는 뺀다', () => {
    const saved = [createMessage(1, today(9), { clientMessageId: 'a' })];
    const rows = toPendingRows(
      [createPending('b', 'sending'), createPending('a', 'failed')],
      saved,
    );

    expect(rows.map((row) => row.id)).toEqual(['b']);
  });
});
