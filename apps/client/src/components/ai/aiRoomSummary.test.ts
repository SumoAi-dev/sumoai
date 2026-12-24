import { describe, expect, it } from 'vitest';
import { AI_SUMMARY_MOCK, type AiChatMessage } from '@/mocks/aiMock';
import { linesWithDecision } from './decideOpenItem';
import {
  messagesAfterNewSummary,
  reapplyDecisions,
  shouldAnnounceSummary,
  findDecision,
  withDecision,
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

  it('고른 답은 질문 개수와 상관없이 다시 붙인다', () => {
    expect(
      reapplyDecisions(['오사카로 가요'], [{ chip: '예산은 얼마로?', label: '80만 원 안쪽' }]),
    ).toEqual(['오사카로 가요', '예산은 얼마로 · 80만 원 안쪽']);
  });
});

describe('linesWithDecision', () => {
  it('요약 줄에 답 글자가 들어 있어도 결정 줄을 붙인다', () => {
    expect(
      linesWithDecision(['유니버설은 1일차'], { chip: '유니버설 날짜', label: '1일차' }),
    ).toEqual(['유니버설은 1일차', '유니버설 날짜 · 1일차']);
  });

  it('같은 결정 줄이 있으면 건너뛴다', () => {
    const lines = ['오사카로 가요', '예산은 얼마로 · 80만 원 안쪽'];
    expect(linesWithDecision(lines, { chip: '예산은 얼마로?', label: '80만 원 안쪽' })).toBe(lines);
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
      { chip: '예산은 얼마로?', label: '80만 원 안쪽' },
      { chip: '숙소는?', label: '호텔' },
    ];
    expect(withDecision(decisions, { chip: '예산은 얼마로?', label: '100만 원 안쪽' })).toEqual([
      { chip: '숙소는?', label: '호텔' },
      { chip: '예산은 얼마로?', label: '100만 원 안쪽' },
    ]);
  });

  it('요약 줄에서 예전 답 줄만 새 답으로 바꾼다', () => {
    const lines = ['오사카로 가요', '예산은 얼마로 · 80만 원 안쪽', '숙소는 · 호텔'];
    expect(
      linesWithDecision(
        lines,
        { chip: '예산은 얼마로?', label: '100만 원 안쪽' },
        { chip: '예산은 얼마로?', label: '80만 원 안쪽' },
      ),
    ).toEqual(['오사카로 가요', '예산은 얼마로 · 100만 원 안쪽', '숙소는 · 호텔']);
  });
});

describe('다른 항목의 결정 줄', () => {
  it('앞부분 글자가 같은 다른 항목의 줄은 덮어쓰지 않는다', () => {
    const lines = ['오사카로 가요', '숙소 · 위치 · 난바'];
    expect(linesWithDecision(lines, { chip: '숙소?', label: '호텔' })).toEqual([
      '오사카로 가요',
      '숙소 · 위치 · 난바',
      '숙소 · 호텔',
    ]);
  });

  it('칩 끝의 물음표만 다르면 같은 항목으로 보고 바꾼다', () => {
    const decisions = [{ chip: '예산은?', label: '80만 원' }];
    expect(findDecision(decisions, '예산은')).toEqual({ chip: '예산은?', label: '80만 원' });
    expect(withDecision(decisions, { chip: '예산은', label: '100만 원' })).toEqual([
      { chip: '예산은', label: '100만 원' },
    ]);
  });
});
