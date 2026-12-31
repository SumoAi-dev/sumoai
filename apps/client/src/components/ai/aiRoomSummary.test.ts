import { describe, expect, it } from 'vitest';
import { AI_SUMMARY_MOCK, type AiChatMessage } from '@/mocks/aiMock';
import { linesWithDecision } from './decideOpenItem';
import {
  messagesAfterNewSummary,
  reapplyDecisions,
  shouldAnnounceSummary,
  findDecision,
  withDecision,
  withoutVoted,
} from './aiRoomSummary';

const confirm: AiChatMessage = { id: 'confirm', kind: 'confirm', text: '모두 정함' };
const greeting: AiChatMessage = { id: 'summary-0', kind: 'ai', text: '정리했어요' };

describe('messagesAfterNewSummary', () => {
  it('새 질문이 있으면 확정 카드를 지운다', () => {
    expect(messagesAfterNewSummary([greeting, confirm], 2)).toEqual([greeting]);
  });

  it('새 질문이 없으면 확정 카드를 그대로 둔다', () => {
    expect(messagesAfterNewSummary([greeting, confirm], 0)).toEqual([greeting, confirm]);
  });

  it('고른 답은 질문 개수와 상관없이 다시 반영한다', () => {
    expect(
      reapplyDecisions(
        ['오사카로 가요'],
        [{ itemKey: 'budget', chip: '예산은 얼마로?', label: '80만 원 안쪽' }],
      ),
    ).toEqual(['오사카로 가요', '예산은 얼마로 · 80만 원 안쪽']);
  });

  it('새 요약에 미정이 남아 있으면 고른 답으로 다시 고친다', () => {
    expect(
      reapplyDecisions(
        ['날짜는 16~17일', '예산 15만 원', '저녁: 미정'],
        [{ itemKey: 'dinner', chip: '저녁은 뭘로?', label: '고기' }],
      ),
    ).toEqual(['날짜는 16~17일', '예산 15만 원', '저녁: 고기']);
  });
});

describe('linesWithDecision', () => {
  it('같은 항목인지 분명하지 않으면 답 글자가 들어 있어도 결정 줄을 붙인다', () => {
    const lines = ['유니버설은 1일차'];
    expect(
      linesWithDecision(lines, {
        itemKey: 'universal-date',
        chip: '유니버설 날짜',
        label: '1일차',
      }),
    ).toEqual([...lines, '유니버설 날짜 · 1일차']);
  });

  it('같은 결정 줄이 있으면 건너뛴다', () => {
    const lines = ['오사카로 가요', '예산은 얼마로 · 80만 원 안쪽'];
    expect(
      linesWithDecision(lines, {
        itemKey: 'budget',
        chip: '예산은 얼마로?',
        label: '80만 원 안쪽',
      }),
    ).toBe(lines);
  });
});

describe('shouldAnnounceSummary', () => {
  it('같은 questions 배열이면 다시 알리지 않는다', () => {
    const questions = AI_SUMMARY_MOCK.questions;
    expect(shouldAnnounceSummary(questions, questions)).toBe(false);
  });

  it('다른 questions 배열이면 새 정리본으로 알린다', () => {
    expect(shouldAnnounceSummary(AI_SUMMARY_MOCK.questions, [...AI_SUMMARY_MOCK.questions])).toBe(
      true,
    );
  });
});

describe('같은 질문에 다시 답하기', () => {
  it('decisions 에서 예전 답을 새 답으로 바꾸고 다른 질문의 답은 둔다', () => {
    const decisions = [
      { itemKey: 'budget', chip: '예산은 얼마로?', label: '80만 원 안쪽' },
      { itemKey: 'lodging', chip: '숙소는?', label: '호텔' },
    ];
    expect(
      withDecision(decisions, {
        itemKey: 'budget',
        chip: '예산은 얼마로?',
        label: '100만 원 안쪽',
      }),
    ).toEqual([
      { itemKey: 'lodging', chip: '숙소는?', label: '호텔' },
      { itemKey: 'budget', chip: '예산은 얼마로?', label: '100만 원 안쪽' },
    ]);
  });

  it('요약 줄에서 예전 답 줄만 새 답으로 바꾼다', () => {
    const lines = ['오사카로 가요', '예산은 얼마로 · 80만 원 안쪽', '숙소는 · 호텔'];
    expect(
      linesWithDecision(
        lines,
        { itemKey: 'budget', chip: '예산은 얼마로?', label: '100만 원 안쪽' },
        { itemKey: 'budget', chip: '예산은 얼마로?', label: '80만 원 안쪽' },
      ),
    ).toEqual(['오사카로 가요', '예산은 얼마로 · 100만 원 안쪽', '숙소는 · 호텔']);
  });
});

describe('다른 항목의 결정 줄', () => {
  it('앞부분 글자가 같은 다른 항목의 줄은 덮어쓰지 않는다', () => {
    const lines = ['오사카로 가요', '숙소 · 위치 · 난바'];
    expect(linesWithDecision(lines, { itemKey: 'lodging', chip: '숙소?', label: '호텔' })).toEqual([
      '오사카로 가요',
      '숙소 · 위치 · 난바',
      '숙소 · 호텔',
    ]);
  });

  it('itemKey 가 같으면 칩 끝의 물음표가 달라도 같은 항목으로 보고 바꾼다', () => {
    const decisions = [{ itemKey: 'budget', chip: '예산은?', label: '80만 원' }];
    expect(findDecision(decisions, 'budget')).toEqual({
      itemKey: 'budget',
      chip: '예산은?',
      label: '80만 원',
    });
    expect(
      withDecision(decisions, { itemKey: 'budget', chip: '예산은', label: '100만 원' }),
    ).toEqual([{ itemKey: 'budget', chip: '예산은', label: '100만 원' }]);
  });
});

describe('칩이 같고 itemKey 가 다른 결정', () => {
  const lodging = { itemKey: 'lodging-budget', chip: '예산은?', label: '80만 원' };
  const transport = { itemKey: 'transport-budget', chip: '예산은?', label: '80만 원' };

  it('둘 다 결정으로 남는다', () => {
    expect(withDecision([lodging], transport)).toEqual([lodging, transport]);
    expect(findDecision([lodging, transport], 'transport-budget')).toBe(transport);
  });

  it('itemKey 가 같으면 새 답으로 바뀐다', () => {
    const changed = { ...lodging, label: '100만 원' };
    expect(withDecision([lodging, transport], changed)).toEqual([transport, changed]);
  });

  it('칩 · 답이 같아도 요약에 줄이 각각 남는다', () => {
    expect(reapplyDecisions(['오사카'], [lodging, transport])).toEqual([
      '오사카',
      '예산은 · 80만 원',
      '예산은 · 80만 원',
    ]);
  });

  it('하나를 바꿔도 다른 하나의 줄은 그대로 남는다', () => {
    const lines = reapplyDecisions(['오사카'], [lodging, transport]);
    const changed = { ...lodging, label: '100만 원' };
    const decisions = withDecision([lodging, transport], changed);
    expect(linesWithDecision(lines, changed, lodging, decisions)).toEqual([
      '오사카',
      '예산은 · 100만 원',
      '예산은 · 80만 원',
    ]);
  });

  it('하나를 다른 쪽과 같은 답으로 바꿔도 줄이 하나로 합쳐지지 않는다', () => {
    const lines = ['오사카', '예산은 · 100만 원', '예산은 · 80만 원'];
    const previous = { ...lodging, label: '100만 원' };
    const decisions = withDecision([previous, transport], lodging);
    expect(linesWithDecision(lines, lodging, previous, decisions)).toEqual([
      '오사카',
      '예산은 · 80만 원',
      '예산은 · 80만 원',
    ]);
  });

  it('요약 줄의 미정을 고친 뒤에도 두 답이 따로 남고, 하나를 바꿔도 다른 하나는 그대로다', () => {
    const lines = reapplyDecisions(['예산 미정'], [lodging, transport]);
    expect(lines).toEqual(['예산 80만 원', '예산은 · 80만 원']);

    const changed = { ...lodging, label: '100만 원' };
    const decisions = withDecision([lodging, transport], changed);
    expect(linesWithDecision(lines, changed, lodging, decisions)).toEqual([
      '예산 80만 원',
      '예산은 · 100만 원',
    ]);
  });
});

describe('withoutVoted', () => {
  it('투표로 정해진 항목은 전에 고른 답을 버리고, 다른 항목의 답은 남긴다', () => {
    const picked = { itemKey: 'kyoto-day', chip: '교토는?', label: '안 가기' };
    const budget = { itemKey: 'budget', chip: '예산은?', label: '80만 원' };
    const vote = { itemKey: 'kyoto-day', chip: '교토는 며칠째에?', label: '3일차' };

    const kept = withoutVoted([picked, budget], [vote]);

    expect(kept).toEqual([budget]);
    expect(reapplyDecisions(['오사카로 가요'], [...kept, vote])).toEqual([
      '오사카로 가요',
      '예산은 · 80만 원',
      '교토는 며칠째에 · 3일차',
    ]);
  });
});
