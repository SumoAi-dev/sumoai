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
});
