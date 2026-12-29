import { describe, expect, it } from 'vitest';
import { getQuickChipDeadline } from './quickDeadline';
import { getDeadlineLabel, getSourceLabel, isVoteClosed } from './voteLabels';

// 2026년 12월 14일 (월) 16:03
const NOW = new Date(2026, 11, 14, 16, 3);

describe('getDeadlineLabel', () => {
  it('오늘 · 내일 · 그 뒤 날짜와 남은 시간을 보여 준다', () => {
    expect(getDeadlineLabel(new Date(2026, 11, 14, 23, 0), NOW, false)).toBe(
      '오늘 23:00 마감 · 6시간 남음',
    );
    expect(getDeadlineLabel(new Date(2026, 11, 15, 0, 0), NOW, false)).toBe(
      '내일 00:00 마감 · 7시간 남음',
    );
    expect(getDeadlineLabel(new Date(2026, 11, 17, 16, 10), NOW, false)).toBe(
      '12월 17일 (목) 16:10 마감 · 3일 남음',
    );
    expect(getDeadlineLabel(new Date(2026, 11, 14, 16, 3, 20), NOW, false)).toBe(
      '오늘 16:03 마감 · 1분 남음',
    );
  });

  it('끝난 투표는 종료 문구로 바뀐다', () => {
    expect(getDeadlineLabel(new Date(2026, 11, 14, 12, 0), NOW, true)).toBe(
      '투표 종료 · 오늘 12:00',
    );
  });
});

describe('isVoteClosed', () => {
  it('서버 값이 open 이어도 마감 시각이 지났으면 끝난 것으로 본다', () => {
    expect(isVoteClosed({ status: 'open', deadline: NOW.toISOString() }, NOW)).toBe(true);
    const later = new Date(NOW.getTime() + 1).toISOString();
    expect(isVoteClosed({ status: 'open', deadline: later }, NOW)).toBe(false);
    expect(isVoteClosed({ status: 'closed', deadline: later }, NOW)).toBe(true);
  });
});

describe('getSourceLabel', () => {
  it('AI 투표는 이유, 직접 만든 투표는 만든 사람을 보여 준다', () => {
    const createdBy = { userId: '3', name: '재영' };
    expect(getSourceLabel({ isAiGenerated: true, reason: '의견이 갈렸어요', createdBy })).toBe(
      '의견이 갈렸어요',
    );
    expect(getSourceLabel({ isAiGenerated: false, reason: null, createdBy })).toBe(
      '재영님이 만든 투표',
    );
    expect(getSourceLabel({ isAiGenerated: false, reason: null, createdBy: null })).toBe('');
  });
});

describe('getQuickChipDeadline', () => {
  it('시간 칩은 10분 단위로 올리고, 오늘 밤은 다음 날 00:00', () => {
    expect(getQuickChipDeadline('oneHour', NOW)).toEqual(new Date(2026, 11, 14, 17, 10));
    expect(getQuickChipDeadline('threeHours', NOW)).toEqual(new Date(2026, 11, 14, 19, 10));
    expect(getQuickChipDeadline('tonight', NOW)).toEqual(new Date(2026, 11, 15, 0, 0));
    expect(getQuickChipDeadline('tomorrow', NOW)).toEqual(new Date(2026, 11, 15, 16, 10));
  });
});
