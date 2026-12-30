import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AttemptLimiter } from './attempt-limiter.util.ts';

const CLEANUP_SIZE = 10_000;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: 0 });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('기록이 많이 쌓여도 지난 기록 훑기는 1분에 한 번만 한다', () => {
  const limiter = new AttemptLimiter({ maxAttempts: 5, windowMs: 30_000 });
  for (let index = 0; index < CLEANUP_SIZE; index += 1) {
    limiter.consume(`old-${index}`);
  }
  // 훑을 때만 Map 을 처음부터 끝까지 돈다
  const scan = vi.spyOn(Map.prototype, Symbol.iterator);

  limiter.consume('a');
  limiter.consume('b');
  expect(scan).toHaveBeenCalledTimes(1);

  // 1분 뒤에는 다시 훑고, 지난 기록이 지워져 그다음부터는 훑지 않는다
  vi.setSystemTime(60_000);
  limiter.consume('c');
  expect(scan).toHaveBeenCalledTimes(2);
  vi.setSystemTime(120_000);
  limiter.consume('d');
  expect(scan).toHaveBeenCalledTimes(2);
});
