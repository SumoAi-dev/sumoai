import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startIntervalTask } from './interval-task.util.ts';

const INTERVAL_MS = 60_000;

describe('startIntervalTask', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('시작하자마자 한 번 부르고, 간격마다 다시 부른다. 멈추면 더 부르지 않는다', async () => {
    const task = vi.fn(async () => {});

    const stop = startIntervalTask('test', task, INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(0);
    expect(task).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 2);
    expect(task).toHaveBeenCalledTimes(3);

    stop();
    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 2);
    expect(task).toHaveBeenCalledTimes(3);
  });

  it('앞 차례가 끝나지 않았으면 겹쳐 부르지 않는다', async () => {
    // 앞 차례를 끝내는 스위치. 처음 부를 때 채워진다.
    const pending: { finish?: () => void } = {};
    const task = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          pending.finish = resolve;
        }),
    );

    const stop = startIntervalTask('test', task, INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS * 3);
    expect(task).toHaveBeenCalledTimes(1);

    pending.finish?.();
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);
    expect(task).toHaveBeenCalledTimes(2);
    stop();
  });

  it('task 가 실패해도 다음 차례에 다시 부른다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const task = vi.fn(async () => {
      throw new Error('boom');
    });

    const stop = startIntervalTask('test', task, INTERVAL_MS);
    await vi.advanceTimersByTimeAsync(INTERVAL_MS);
    expect(task).toHaveBeenCalledTimes(2);
    stop();
  });
});
