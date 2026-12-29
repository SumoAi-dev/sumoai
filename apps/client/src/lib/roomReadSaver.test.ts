import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, NetworkError } from '@/lib/api';
import { RoomReadSaver } from './roomReadSaver';

function setup() {
  const save = vi.fn<(messageId: string) => Promise<void>>().mockResolvedValue();
  const onSaved = vi.fn<(messageId: string, isWatching: boolean) => void>();
  const saver = new RoomReadSaver();
  const watch = (messageId: string) => saver.watch(messageId, { save, onSaved });
  const savedIds = () => save.mock.calls.map(([messageId]) => messageId);
  return { saver, save, onSaved, watch, savedIds };
}

describe('RoomReadSaver', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('저장하는 동안 온 메시지는 마지막 것만 이어서 저장한다', async () => {
    const { watch, onSaved, savedIds } = setup();

    watch('10');
    watch('11');
    watch('12');
    await vi.runAllTimersAsync();

    expect(savedIds()).toEqual(['10', '12']);
    expect(onSaved).toHaveBeenCalledExactlyOnceWith('12', true);
  });

  it('저장에 실패하면 잠시 뒤 그사이 온 최신 메시지를 저장한다', async () => {
    const { watch, save, onSaved, savedIds } = setup();
    save.mockRejectedValueOnce(new NetworkError(''));

    watch('10');
    watch('11');
    await vi.runAllTimersAsync();

    expect(savedIds()).toEqual(['10', '11']);
    expect(onSaved).toHaveBeenCalledExactlyOnceWith('11', true);
  });

  it('계속 실패하면 세 번까지만 다시 해 본다', async () => {
    const { watch, save, onSaved } = setup();
    save.mockRejectedValue(new NetworkError(''));

    watch('10');
    await vi.runAllTimersAsync();

    expect(save).toHaveBeenCalledTimes(4);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it('저장하는 동안 방을 벗어나면 보내던 것만 끝내고, 남은 것은 돌아왔을 때 저장한다', async () => {
    const { saver, watch, onSaved, savedIds } = setup();

    watch('10');
    watch('11');
    saver.stop();
    await vi.runAllTimersAsync();

    expect(savedIds()).toEqual(['10']);
    expect(onSaved).toHaveBeenCalledExactlyOnceWith('10', false);

    watch('11');
    await vi.runAllTimersAsync();

    expect(savedIds()).toEqual(['10', '11']);
    expect(onSaved).toHaveBeenLastCalledWith('11', true);
  });

  it('방을 보고 있지 않으면 다시 시도하지 않는다', async () => {
    const { saver, watch, save } = setup();
    save.mockRejectedValue(new NetworkError(''));

    watch('10');
    await vi.advanceTimersByTimeAsync(0);
    saver.stop();
    await vi.runAllTimersAsync();

    expect(save).toHaveBeenCalledOnce();
  });

  it('이미 나간 방이면 다시 시도하지 않는다', async () => {
    const { watch, save } = setup();
    save.mockRejectedValue(new ApiError(404, 'ROOM_NOT_FOUND', ''));

    watch('10');
    await vi.runAllTimersAsync();

    expect(save).toHaveBeenCalledOnce();
  });
});
