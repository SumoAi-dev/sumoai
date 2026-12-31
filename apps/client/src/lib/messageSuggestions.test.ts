import type { AiChatLogMessage } from '@sumo-ai/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearSuggestions,
  getSuggestions,
  refreshSuggestions,
  suggestionsKey,
} from './messageSuggestions';

const KEY = suggestionsKey('user-1', 'room-1');
const SUGGESTIONS = [{ chip: '숙소', text: '숙소는 어디로 할까?' }];

function messagesBetween(from: number, to: number): AiChatLogMessage[] {
  return Array.from({ length: to - from + 1 }, (_, index) => ({
    id: String(from + index),
    author: '민지',
    text: `의견 ${from + index}`,
  }));
}

describe('refreshSuggestions', () => {
  const request = vi.fn<() => Promise<typeof SUGGESTIONS>>(async () => SUGGESTIONS);

  beforeEach(() => {
    clearSuggestions();
    request.mockReset();
    request.mockResolvedValue(SUGGESTIONS);
  });

  it('새 메시지 9개면 안 부르고 10개마다 한 번 부른다', async () => {
    for (const [last, calls] of [
      [9, 0],
      [10, 1],
      [19, 1],
      [20, 2],
    ] as const) {
      await refreshSuggestions(KEY, messagesBetween(1, last), request);
      expect(request).toHaveBeenCalledTimes(calls);
    }
  });

  it('잡담은 세지 않는다', async () => {
    const noise = { id: '10', author: '준호', text: 'ㅋㅋ' };
    await refreshSuggestions(KEY, [...messagesBetween(1, 9), noise], request);
    expect(request).not.toHaveBeenCalled();
  });

  it('300개가 찬 방에서도 새 메시지 10개마다 부른다', async () => {
    for (const [last, calls] of [
      [300, 1],
      [309, 1],
      [310, 2],
    ] as const) {
      await refreshSuggestions(KEY, messagesBetween(last - 299, last), request);
      expect(request).toHaveBeenCalledTimes(calls);
    }
  });

  it('방에 다시 들어와도 전에 받은 추천을 보여 주고 다시 부르지 않는다', async () => {
    await refreshSuggestions(KEY, messagesBetween(1, 10), request);
    await refreshSuggestions(KEY, messagesBetween(1, 10), request);
    expect(request).toHaveBeenCalledOnce();
    expect(getSuggestions(KEY).suggestions).toEqual(SUGGESTIONS);
    // 다른 사용자 · 다른 방과 섞이지 않는다
    expect(getSuggestions(suggestionsKey('user-2', 'room-1')).suggestions).toEqual([]);
    expect(getSuggestions(suggestionsKey('user-1', 'room-2')).suggestions).toEqual([]);
  });

  it('실패하면 이전 추천을 두고, 다음 새 메시지가 왔을 때 다시 부른다', async () => {
    await refreshSuggestions(KEY, messagesBetween(1, 10), request);
    request.mockRejectedValueOnce(new Error('AI_FAILED'));
    await refreshSuggestions(KEY, messagesBetween(1, 20), request);
    expect(getSuggestions(KEY)).toMatchObject({ suggestions: SUGGESTIONS, lastMessageId: '10' });

    await refreshSuggestions(KEY, messagesBetween(1, 20), request);
    expect(request).toHaveBeenCalledTimes(2);
    await refreshSuggestions(KEY, messagesBetween(1, 21), request);
    expect(request).toHaveBeenCalledTimes(3);
    expect(getSuggestions(KEY).lastMessageId).toBe('21');
  });

  it('부르는 중에는 겹쳐 부르지 않는다', async () => {
    await Promise.all([
      refreshSuggestions(KEY, messagesBetween(1, 10), request),
      refreshSuggestions(KEY, messagesBetween(1, 11), request),
    ]);
    expect(request).toHaveBeenCalledOnce();
  });
});
