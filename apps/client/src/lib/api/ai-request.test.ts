import { MAX_AI_CHAT_MESSAGES, MAX_AI_TEXT_LENGTH, toAiRequestMessages } from '@sumo-ai/shared';
import { describe, expect, it } from 'vitest';

describe('toAiRequestMessages', () => {
  it('긴 글은 자르고 최근 대화만 남긴다', () => {
    const messages = Array.from({ length: MAX_AI_CHAT_MESSAGES + 1 }, (_, index) => ({
      author: '민지',
      text:
        index === MAX_AI_CHAT_MESSAGES ? '가'.repeat(MAX_AI_TEXT_LENGTH + 1) : `의견 ${index + 1}`,
    }));

    const clipped = toAiRequestMessages(messages);

    expect(clipped).toHaveLength(MAX_AI_CHAT_MESSAGES);
    expect(clipped[0]?.text).toBe('의견 2');
    expect(clipped.at(-1)?.text).toHaveLength(MAX_AI_TEXT_LENGTH);
  });
});
