import { describe, expect, it } from 'vitest';
import { AI_SUMMARY_MOCK, type AiChatMessage } from '@/mocks/aiMock';
import { decideOpenItem, linesWithDecision } from './decideOpenItem';

const open = AI_SUMMARY_MOCK.questions;
const ask = (id: string): AiChatMessage => ({ id: `q-${id}`, kind: 'question', openItemId: id });

describe('decideOpenItem', () => {
  it('고르면 내 답 · AI 답을 붙이고 다음 것을 묻는다', () => {
    const next = decideOpenItem([ask('kuromon')], open, 'kuromon', 0);
    expect(next.map((message) => message.id)).toEqual([
      'q-kuromon',
      'ans-kuromon',
      'ack-kuromon',
      'q-kyoto',
    ]);
  });

  it('같은 카드를 두 번 골라도 한 번만 반영한다', () => {
    const once = decideOpenItem([ask('kuromon')], open, 'kuromon', 0);
    expect(decideOpenItem(once, open, 'kuromon', 1)).toBe(once);
  });

  it('전부 고르면 모두 정함을 붙인다', () => {
    let messages = [ask('kuromon')];
    for (const item of open) messages = decideOpenItem(messages, open, item.id, 0);
    expect(messages.at(-1)?.kind).toBe('confirm');
  });

  it('넘기면 카드를 지우고 다음 것을 묻고, 모두 정함은 뜨지 않는다', () => {
    let messages = decideOpenItem([ask('kuromon')], open, 'kuromon', null);
    expect(messages.some((message) => message.id === 'q-kuromon')).toBe(false);
    expect(messages.at(-1)).toEqual(ask('kyoto'));
    messages = decideOpenItem(messages, open, 'kyoto', 0);
    messages = decideOpenItem(messages, open, 'budget', 0);
    expect(messages.some((message) => message.kind === 'confirm')).toBe(false);
  });
});

describe('linesWithDecision', () => {
  it('고른 답을 확정 줄에 붙인다', () => {
    expect(
      linesWithDecision(['오사카로 가요'], {
        itemKey: 'budget',
        chip: '예산은 얼마로?',
        label: '80만 원 안쪽',
      }),
    ).toEqual(['오사카로 가요', '예산은 얼마로 · 80만 원 안쪽']);
  });

  it('요약 줄의 미정을 고른 답으로 바꾼다', () => {
    expect(
      linesWithDecision(['날짜는 16~17일', '예산 15만 원', '저녁: 미정'], {
        itemKey: 'dinner',
        chip: '저녁은 뭘로?',
        label: '고기',
      }),
    ).toEqual(['날짜는 16~17일', '예산 15만 원', '저녁: 고기']);
  });

  it('여러 미정이 한 줄에 있으면 고른 항목만 반영하고 나머지는 미정으로 둔다', () => {
    expect(
      linesWithDecision(['날짜 확정', '예산 15만 원', '숙소 위치, 저녁 메뉴, 이동 수단은 미정'], {
        itemKey: 'dinner',
        chip: '저녁 메뉴는?',
        label: '고기',
      }),
    ).toEqual(['날짜 확정', '예산 15만 원', '숙소 위치, 이동 수단: 미정', '저녁 메뉴는 · 고기']);
  });

  it('항목 이름이 조금 다르면 그 줄은 두고 결정 줄을 붙인다', () => {
    const lines = ['날짜 확정', '예산 15만 원', '저녁: 고기로 정함 / 숙소 위치·이동 수단은 미정'];
    expect(
      linesWithDecision(lines, {
        itemKey: 'dinner',
        chip: '저녁 메뉴는?',
        label: '고기',
      }),
    ).toEqual([...lines, '저녁 메뉴는 · 고기']);
  });

  it('이미 반영한 답을 바꾸면 그 줄만 새 답으로 고친다', () => {
    expect(
      linesWithDecision(
        ['날짜는 16~17일', '예산 15만 원', '저녁: 고기'],
        { itemKey: 'dinner', chip: '저녁은 뭘로?', label: '회' },
        { itemKey: 'dinner', chip: '저녁은 뭘로?', label: '고기' },
      ),
    ).toEqual(['날짜는 16~17일', '예산 15만 원', '저녁: 회']);
  });

  const dinner = { itemKey: 'dinner', chip: '저녁은 뭘로?', label: '고기' };

  it('단어 하나만 같은 다른 항목의 줄은 고치지 않는다', () => {
    const lodging = { itemKey: 'lodging-budget', chip: '숙소 예산은?', label: '80만 원' };
    expect(linesWithDecision(['교통 예산: 미정'], lodging)).toEqual([
      '교통 예산: 미정',
      '숙소 예산은 · 80만 원',
    ]);
  });

  it('괄호 속 후보는 정한 답으로 보지 않는다', () => {
    expect(linesWithDecision(['저녁(고기/회) 미정'], dinner)).toEqual([
      '저녁(고기/회) 미정',
      '저녁은 뭘로 · 고기',
    ]);
  });

  it.each([
    ['숙소와 저녁은 미정', '숙소: 미정'],
    ['저녁과 숙소는 미정', '숙소: 미정'],
    ['숙소, 저녁, 교통은 미정', '숙소, 교통: 미정'],
  ])('묶인 미정에서 고른 항목만 뺀다: %s', (line, rest) => {
    expect(linesWithDecision([line], dinner)).toEqual([rest, '저녁은 뭘로 · 고기']);
  });

  it('한 줄에 여러 항목이 있어도 고른 항목의 구절만 고친다', () => {
    expect(linesWithDecision(['숙소: 미정 / 저녁: 미정'], dinner)).toEqual([
      '숙소: 미정 / 저녁: 고기',
    ]);
    expect(
      linesWithDecision(['점심: 고기 / 저녁: 고기'], { ...dinner, label: '회' }, dinner),
    ).toEqual(['점심: 고기 / 저녁: 회']);
  });

  it('요약에 이미 정한 것으로 적혀 있으면 또 붙이지 않는다', () => {
    const lines = ['저녁은 고기로 정함'];
    expect(linesWithDecision(lines, dinner)).toBe(lines);
    expect(linesWithDecision(['저녁은 고기 말고 회'], dinner)).toEqual([
      '저녁은 고기 말고 회',
      '저녁은 뭘로 · 고기',
    ]);
  });
});
