import { describe, expect, it } from 'vitest';
import { formatRelativeTime } from './formatRelativeTime';

// 테스트를 돌리는 컴퓨터의 시간대와 상관없게 그 지역 시각으로 만든다.
const NOW = new Date(2026, 11, 28, 15, 0, 0);
const format = (...date: [number, number, number, number, number, number]) =>
  formatRelativeTime(new Date(...date).toISOString(), NOW);

describe('formatRelativeTime', () => {
  it('1분이 안 됐거나 미래 시각이면 방금', () => {
    expect(format(2026, 11, 28, 14, 59, 1)).toBe('방금');
    expect(format(2026, 11, 28, 15, 0, 30)).toBe('방금');
  });

  it('오늘이면 몇 분 전 · 몇 시간 전', () => {
    expect(format(2026, 11, 28, 14, 59, 0)).toBe('1분 전');
    expect(format(2026, 11, 28, 14, 0, 1)).toBe('59분 전');
    expect(format(2026, 11, 28, 14, 0, 0)).toBe('1시간 전');
    expect(format(2026, 11, 28, 0, 0, 0)).toBe('15시간 전');
  });

  it('날짜가 바뀌었으면 어제 · 며칠 전', () => {
    expect(format(2026, 11, 27, 23, 59, 59)).toBe('어제');
    expect(format(2026, 11, 26, 23, 0, 0)).toBe('2일 전');
    expect(format(2026, 11, 22, 0, 0, 0)).toBe('6일 전');
  });

  it('일주일이 넘으면 날짜, 다른 해면 연도까지', () => {
    expect(format(2026, 11, 21, 23, 0, 0)).toBe('12월 21일');
    expect(format(2025, 11, 13, 9, 0, 0)).toBe('2025년 12월 13일');
  });
});
