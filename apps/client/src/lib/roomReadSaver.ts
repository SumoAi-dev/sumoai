import { toAppError } from '@/lib/appError';

// 저장에 실패하면 기다렸다 다시 해 보는 시간과 횟수
const RETRY_DELAY_MS = 3000;
const MAX_RETRIES = 3;

type Handlers = {
  save: (messageId: string) => Promise<void>;
  // messageId 까지 저장했다. isWatching 은 그때도 방을 보고 있었는지다.
  onSaved: (messageId: string, isWatching: boolean) => void;
};

// 채팅방에서 어디까지 읽었는지 저장한다. 메시지가 연달아 와도 요청은 한 번에 하나만 보내고,
// 그사이 온 것은 마지막 것만 이어서 저장한다.
export class RoomReadSaver {
  // 저장할 메시지와, 마지막으로 저장한 메시지
  private targetId: string | null = null;
  private savedId: string | null = null;
  private handlers: Handlers | null = null;
  private isWatching = false;
  private isSaving = false;
  private retryCount = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  // 방을 보고 있고, messageId 까지 화면에 보여 줬다
  watch(messageId: string, handlers: Handlers) {
    this.targetId = messageId;
    this.handlers = handlers;
    this.isWatching = true;
    this.retryCount = 0;
    void this.saveUntilLatest();
  }

  // 방을 보고 있지 않다. 보내는 중인 것만 끝까지 하고, 새로 보내거나 다시 시도하지 않는다.
  stop() {
    this.isWatching = false;
    clearTimeout(this.retryTimer);
  }

  private async saveUntilLatest() {
    clearTimeout(this.retryTimer);
    if (this.isSaving) {
      return;
    }
    this.isSaving = true;
    try {
      while (this.isWatching && this.targetId !== null && this.targetId !== this.savedId) {
        const messageId = this.targetId;
        await this.handlers?.save(messageId);
        this.savedId = messageId;
      }
      if (this.savedId !== null) {
        this.handlers?.onSaved(this.savedId, this.isWatching);
      }
    } catch (error) {
      // 끝내 실패해도 다음 메시지가 오거나 방에 다시 들어오면 저장되므로 화면에 알리지 않는다
      console.warn('[room] 읽음 저장 실패', error);
      this.scheduleRetry(error);
    } finally {
      this.isSaving = false;
    }
  }

  // 저장하는 동안 온 메시지도 함께 다시 시도한다. 이미 나간 방이면 다시 해도 같다.
  private scheduleRetry(error: unknown) {
    const canRetry = this.isWatching && this.retryCount < MAX_RETRIES;
    if (!canRetry || toAppError(error).code === 'ROOM_NOT_FOUND') {
      return;
    }
    this.retryCount += 1;
    this.retryTimer = setTimeout(() => void this.saveUntilLatest(), RETRY_DELAY_MS);
  }
}
