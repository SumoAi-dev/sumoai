import { describe, expect, it } from 'vitest';
import { getVoteClosedNotice } from './voteClosedNotice';
import { getVoteResults } from './voteResults';

const winner = (title: string, optionId = 1) => ({ optionId, title, voteCount: 2 });
const notice = (
  titles: string[],
  changes: Partial<Parameters<typeof getVoteClosedNotice>[0]> = {},
  name: string | null = null,
) =>
  getVoteClosedNotice(
    {
      closeReason: 'deadline',
      isMultipleChoice: false,
      winners: titles.map((title, index) => winner(title, index)),
      ...changes,
    },
    name,
  );

const results = (counts: number[], votedCount: number) =>
  getVoteResults({
    votedCount,
    options: counts.map((voteCount, index) => ({
      id: String(index),
      title: '',
      description: '',
      voteCount,
    })),
  }).map(({ percent, isWinner }) => [percent, isWinner]);

describe('getVoteClosedNotice', () => {
  it('마감 이유에 따라 앞말이 바뀐다', () => {
    expect(notice(['1일차 금요일'])).toBe('투표가 끝났어요 · 1일차 금요일로 정해졌어요');
    expect(notice(['1일차 금요일'], { closeReason: 'owner' }, '재영')).toBe(
      '재영님이 마감했어요 · 1일차 금요일로 정해졌어요',
    );
    expect(notice(['1일차 금요일'], { closeReason: 'owner' })).toBe(
      '탈퇴한 사용자가 마감했어요 · 1일차 금요일로 정해졌어요',
    );
    expect(notice(['1일차 금요일'], { closeReason: 'all_voted' })).toBe(
      '모두 투표했어요 · 1일차 금요일로 정해졌어요',
    );
  });

  it('받침에 따라 로 · 으로를 붙인다', () => {
    expect(notice(['부산'])).toContain('부산으로 정해졌어요');
    expect(notice(['제주도'])).toContain('제주도로 정해졌어요');
    expect(notice(['서울'])).toContain('서울로 정해졌어요');
    expect(notice(['18:00'])).toContain('18:00으로 정해졌어요');
  });

  it('동점 · 0표 · 긴 이름은 짧은 문구를 쓴다', () => {
    expect(notice(['A', 'B'])).toBe('투표가 끝났어요 · 두 선택지가 같은 표를 받았어요');
    expect(notice(['A', 'B'], { isMultipleChoice: true })).toBe('투표가 끝났어요 · 1위가 2개예요');
    expect(notice(['A', 'B', 'C'])).toBe('투표가 끝났어요 · 1위가 3개예요');
    expect(notice([])).toBe('투표가 끝났어요 · 아무도 투표하지 않았어요');
    expect(notice(['첫째 날 오전에 유니버설 스튜디오'])).toBe('투표가 끝났어요 · 1위가 정해졌어요');
  });
});

describe('getVoteResults', () => {
  it('비율은 사람 수로 나누고, 동점이면 모두 1위, 0표면 1위가 없다', () => {
    expect(results([2, 1, 2], 3)).toEqual([
      [67, true],
      [33, false],
      [67, true],
    ]);
    expect(results([0, 0], 0)).toEqual([
      [0, false],
      [0, false],
    ]);
  });
});
