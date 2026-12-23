import { describe, expect, it } from 'vitest';
import { analyzableWindowKey } from './useRoomAi';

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
