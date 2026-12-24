import { describe, expect, it } from 'vitest';
import { analyzableWindowKey, isAutoPausedOn } from './useRoomAi';

const chat = [
  { author: '민지', text: '오사카 어때?' },
  { author: '준호', text: '좋아 3박으로 가자' },
];

describe('analyzableWindowKey', () => {
  it('잡담만 늘면 키가 그대로다', () => {
    expect(analyzableWindowKey([...chat, { author: '민지', text: 'ㅋㅋ' }])).toBe(
      analyzableWindowKey(chat),
    );
  });

  it('의미 있는 메시지가 늘면 키가 바뀐다', () => {
    expect(analyzableWindowKey([...chat, { author: '민지', text: '예산은 80만 원' }])).not.toBe(
      analyzableWindowKey(chat),
    );
  });
});

describe('isAutoPausedOn', () => {
  const limitHitAt = Date.parse('2026-12-24T10:00:00Z');

  it('한도에 걸린 날에는 자동 요청을 멈춘다', () => {
    expect(isAutoPausedOn('2026-12-24', limitHitAt)).toBe(true);
  });

  it('UTC 날짜가 바뀌면 다시 자동으로 정리한다', () => {
    expect(isAutoPausedOn('2026-12-24', Date.parse('2026-12-25T00:00:01Z'))).toBe(false);
  });

  it('한도에 걸린 적이 없으면 멈추지 않는다', () => {
    expect(isAutoPausedOn('', limitHitAt)).toBe(false);
  });
});
