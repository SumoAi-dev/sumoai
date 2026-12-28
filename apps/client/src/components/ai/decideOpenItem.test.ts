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
    ).toEqual(['날짜 확정', '예산 15만 원', '숙소 위치, 이동 수단은 미정 · 저녁 메뉴는 고기']);
  });

  it('이미 고른 답이 있는 줄의 다른 미정은 덮지 않는다', () => {
    const lines = ['날짜 확정', '예산 15만 원', '저녁: 고기로 정함 / 숙소 위치·이동 수단은 미정'];
    expect(
      linesWithDecision(lines, {
        itemKey: 'dinner',
        chip: '저녁 메뉴는?',
        label: '고기',
      }),
    ).toBe(lines);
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
});
