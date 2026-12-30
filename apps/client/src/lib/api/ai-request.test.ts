import {
  MAX_AI_CHAT_MESSAGES,
  MAX_AI_TEXT_LENGTH,
  MAX_SUMMARY_LINES,
  clipSummaryLines,
  toAiRequestMessages,
} from '@sumo-ai/shared';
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

describe('clipSummaryLines', () => {
  it('상한을 넘으면 정리본 세 줄과 최근 고른 답만 남긴다', () => {
    const lines = [
      '요약 1',
      '요약 2',
      '요약 3',
      ...Array.from({ length: MAX_SUMMARY_LINES }, (_, index) => `결정 ${index + 1}`),
    ];

    const clipped = clipSummaryLines(lines);

    expect(clipped).toHaveLength(MAX_SUMMARY_LINES);
    expect(clipped.slice(0, 3)).toEqual(['요약 1', '요약 2', '요약 3']);
    expect(clipped.at(-1)).toBe(`결정 ${MAX_SUMMARY_LINES}`);
    expect(clipped).not.toContain('결정 1');
  });

  it('상한 안이면 그대로 둔다', () => {
    const lines = ['요약 1', '결정 1'];
    expect(clipSummaryLines(lines)).toEqual(lines);
  });
});

describe('잡담과 300개 창', () => {
  it('잡담은 먼저 빼고 300개를 세서, 잡담만 늘면 의미 있는 메시지가 밀리지 않는다', () => {
    const meaningful = Array.from({ length: MAX_AI_CHAT_MESSAGES }, (_, index) => ({
      author: '민지',
      text: `의견 ${index + 1}`,
    }));

    const clipped = toAiRequestMessages([...meaningful, { author: '준호', text: 'ㅋㅋ' }]);

    expect(clipped).toEqual(meaningful);
  });
});

describe('clipSummaryLines 줄 길이', () => {
  it('너무 긴 줄은 요청에 넣을 때만 자른다', () => {
    const lines = ['가'.repeat(MAX_AI_TEXT_LENGTH + 1)];
    expect(clipSummaryLines(lines)[0]).toHaveLength(MAX_AI_TEXT_LENGTH);
    expect(lines[0]).toHaveLength(MAX_AI_TEXT_LENGTH + 1);
  });
});
