import { describe, expect, it } from 'vitest';
import type { AiSummaryResponse } from '@sumo-ai/shared';
import { isAutoPausedOn, nextLastMessageId, shouldReplaceSummary } from './useRoomAi';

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

describe('shouldReplaceSummary', () => {
  const skipped: AiSummaryResponse = {
    lines: ['오사카'],
    questions: [],
    analyzedCount: 2,
    status: 'skipped',
    skipReason: 'unchanged',
    summaryId: 'summary-b',
  };

  it('새 요약은 늘 반영한다', () => {
    expect(shouldReplaceSummary({ ...skipped, status: 'ready' }, 'summary-a')).toBe(true);
  });

  it('응답이 끊겨 못 받은 요약은 건너뛴 응답이어도 반영한다', () => {
    expect(shouldReplaceSummary(skipped, 'summary-a')).toBe(true);
  });

  it('문장 없이 질문만 있는 저장된 요약도 반영한다', () => {
    const question = {
      id: 'summary-b-1',
      itemKey: 'lodging',
      chip: '숙소는?',
      question: '숙소는 어디로 할까요?',
      evidence: '',
      options: [],
    };
    expect(shouldReplaceSummary({ ...skipped, lines: [], questions: [question] }, undefined)).toBe(
      true,
    );
  });

  it('방에 다시 들어와 받은 요약이 없으면 저장된 요약을 반영한다', () => {
    expect(shouldReplaceSummary(skipped, undefined)).toBe(true);
  });

  it('이미 받은 요약이면 직접 고친 줄을 덮지 않는다', () => {
    expect(shouldReplaceSummary(skipped, 'summary-b')).toBe(false);
  });

  it('저장된 요약이 없는 건너뛴 응답은 반영하지 않는다', () => {
    const { summaryId: _summaryId, ...empty } = { ...skipped, lines: [] };
    expect(shouldReplaceSummary(empty, undefined)).toBe(false);
  });
});

describe('nextLastMessageId', () => {
  const ready: AiSummaryResponse = {
    lines: [],
    questions: [],
    analyzedCount: 20,
    status: 'ready',
    summaryId: 'summary-b',
    lastMessageId: '20',
  };
  const skipped: AiSummaryResponse = { ...ready, status: 'skipped', skipReason: 'too_few' };

  it('정리에 성공하면 기준점을 옮긴다', () => {
    expect(nextLastMessageId(ready, 'summary-a', '10')).toBe('20');
  });

  it('이미 받은 정리본의 건너뛴 응답에는 기준점을 옮기지 않는다', () => {
    expect(nextLastMessageId(skipped, 'summary-b', '10')).toBe('10');
  });

  it('못 받은 정리본을 건너뛴 응답으로 받으면 그 정리본의 기준점을 쓴다', () => {
    expect(nextLastMessageId(skipped, undefined, undefined)).toBe('20');
  });
});
