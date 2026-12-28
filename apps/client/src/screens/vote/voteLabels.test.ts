import { describe, expect, it } from 'vitest';
import { getQuickChipDeadline, getTooEarlyChipKeys } from './quickDeadline';
import { getDeadlineLabel, getSourceLabel, isVoteClosed } from './voteLabels';

// 2026년 12월 14일 (월) 16:03
const NOW = new Date(2026, 11, 14, 16, 3);

const openVote = (deadline: Date) => ({
  status: 'open' as const,
  deadline: deadline.toISOString(),
  closedAt: null,
  closeReason: null,
});

describe('getDeadlineLabel', () => {
  it('오늘 · 내일 · 그 뒤 날짜와 남은 시간을 보여 준다', () => {
    expect(getDeadlineLabel(openVote(new Date(2026, 11, 14, 23, 0)), NOW)).toBe(
      '오늘 23:00 마감 · 6시간 남음',
    );
    expect(getDeadlineLabel(openVote(new Date(2026, 11, 15, 0, 0)), NOW)).toBe(
      '내일 00:00 마감 · 7시간 남음',
    );
    expect(getDeadlineLabel(openVote(new Date(2026, 11, 17, 16, 10)), NOW)).toBe(
      '12월 17일 (목) 16:10 마감 · 3일 남음',
    );
    expect(getDeadlineLabel(openVote(new Date(2026, 11, 14, 16, 3, 20)), NOW)).toBe(
      '오늘 16:03 마감 · 1분 남음',
    );
  });

  it('끝난 투표는 종료 문구로 바뀐다', () => {
    const deadline = new Date(2026, 11, 14, 12, 0);
    expect(getDeadlineLabel(openVote(deadline), NOW)).toBe('투표 종료 · 오늘 12:00');
  });

  it('일찍 마감했으면 실제 마감 시각을, 모두 투표했으면 그 이유도 보여 준다', () => {
    const closed = {
      ...openVote(new Date(2026, 11, 15, 0, 0)),
      status: 'closed' as const,
      closedAt: new Date(2026, 11, 14, 15, 40).toISOString(),
    };
    expect(getDeadlineLabel({ ...closed, closeReason: 'owner' }, NOW)).toBe(
      '투표 종료 · 오늘 15:40',
    );
    expect(getDeadlineLabel({ ...closed, closeReason: 'all_voted' }, NOW)).toBe(
      '투표 종료 · 오늘 15:40 · 모두 투표',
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

describe('getTooEarlyChipKeys', () => {
  it('지금 마감보다 이르거나 같은 칩만 막는다', () => {
    expect(getTooEarlyChipKeys(new Date(2026, 11, 14, 23, 0), NOW)).toEqual([
      'oneHour',
      'threeHours',
    ]);
    expect(getTooEarlyChipKeys(new Date(2026, 11, 15, 0, 0), NOW)).toEqual([
      'oneHour',
      'threeHours',
      'tonight',
    ]);
  });
});
