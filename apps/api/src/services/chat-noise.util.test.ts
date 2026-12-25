import { describe, expect, it } from 'vitest';
import {
  countAnalyzableMessages,
  hasEnoughToAutoAnalyze,
  isNoiseChatText,
  keepAnalyzableMessages,
  MIN_AUTO_ANALYZE_MESSAGES,
} from './chat-noise.util.ts';

describe('isNoiseChatText', () => {
  it.each([
    'ㅋㅋㅋ',
    'ㅎㅎㅎ',
    'ㅜㅜ',
    'ㅠㅠ',
    'ㅋㅋ ㅎㅎ',
    'ㅋㅋ!!!',
    'lol',
    'LOL!!',
    'haha',
    'hahaha',
    'lmao',
    '😂😂',
    '...',
    'AI가 일정 관련 내용을 기록하고 있어요',
    '방금 대화를 정리하고 있어요',
  ])('%s 는 분석에서 뺀다', (text) => {
    expect(isNoiseChatText(text)).toBe(true);
  });

  it.each([
    '오사카 가자',
    'ㅋㅋ 오사카 가자',
    '좋아',
    'ㅇㅇ',
    '응',
    'ok',
    '아니',
    '예산은 80만 원',
    '👍',
    '👍🏻',
    '✅',
    '👌',
    '👍 ㅋㅋ',
    '숙소 정리하고 있어요',
  ])('%s 는 분석에 남긴다', (text) => {
    expect(isNoiseChatText(text)).toBe(false);
  });
});

describe('keepAnalyzableMessages', () => {
  it('반응 · 안내 줄은 빼고 결정 · 동의만 남긴다', () => {
    const kept = keepAnalyzableMessages([
      { author: '민지', text: '오사카 가자' },
      { author: '수환', text: 'ㅋㅋㅋ' },
      { author: 'AI', text: 'AI가 일정 관련 내용을 기록하고 있어요' },
      { author: '지우', text: '👍' },
      { author: '나', text: 'ㅋㅋ 예산은 80만 원' },
      { author: '민지', text: '😂' },
    ]);

    expect(kept).toEqual([
      { author: '민지', text: '오사카 가자' },
      { author: '지우', text: '👍' },
      { author: '나', text: 'ㅋㅋ 예산은 80만 원' },
    ]);
    expect(countAnalyzableMessages(kept)).toBe(3);
  });
});

describe('hasEnoughToAutoAnalyze', () => {
  it('필터를 거친 메시지가 10개 미만이면 자동 분석을 하지 않는다', () => {
    const messages = Array.from({ length: 9 }, (_, index) => ({
      author: '민지',
      text: `의견 ${index + 1}`,
    }));
    messages.push({ author: '수환', text: 'ㅋㅋㅋ' });

    expect(countAnalyzableMessages(messages)).toBe(9);
    expect(hasEnoughToAutoAnalyze(messages)).toBe(false);
  });

  it('필터를 거친 메시지가 10개면 자동 분석을 한다', () => {
    const messages = Array.from({ length: MIN_AUTO_ANALYZE_MESSAGES }, (_, index) => ({
      author: '민지',
      text: `의견 ${index + 1}`,
    }));

    expect(hasEnoughToAutoAnalyze(messages)).toBe(true);
  });
});
