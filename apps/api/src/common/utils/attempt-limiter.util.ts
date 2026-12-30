import { HttpError } from '#common/errors/http-error.util.ts';

// 기록이 이만큼 쌓이면 시간이 지난 것을 지운다 (메모리가 계속 늘어나지 않게)
const CLEANUP_SIZE = 10_000;
// 모두 훑는 일이라, 기록이 많아도 이 시간에 한 번만 한다 (요청마다 훑으면 서버가 느려진다)
const CLEANUP_INTERVAL_MS = 60_000;

type Entry = { count: number; expiresAt: number };

type Options = {
  // 이 횟수만큼 시도하면 막는다
  maxAttempts: number;
  // 첫 시도부터 세는 시간. 횟수를 다 쓰면 마지막 시도부터 이 시간 동안 막는다.
  windowMs: number;
};

// 같은 열쇠(이메일 · IP 등)로 짧은 시간에 너무 많이 시도하면 429 로 막는다.
// 서버 메모리에만 두므로 서버를 다시 켜면 사라지고, 서버가 여러 대면 따로 센다.
export class AttemptLimiter {
  private readonly entries = new Map<string, Entry>();
  private readonly options: Options;
  private nextCleanupAt = 0;

  constructor(options: Options) {
    this.options = options;
  }

  // 시도하기 전에 부른다. 결과를 기다리지 않고 먼저 세므로, 한꺼번에 여러 번 보내도 횟수를 넘길 수 없다.
  consume(key: string): void {
    if (!this.tryConsume(key)) {
      throw new HttpError(429, 'TOO_MANY_REQUESTS', '잠시 후 다시 시도해 주세요.');
    }
  }

  // consume 과 같지만 막혔을 때 에러 대신 false 를 돌려준다. 막혔다는 사실을 응답에 드러내지 않을 때 쓴다.
  tryConsume(key: string): boolean {
    const now = Date.now();
    const saved = this.entries.get(key);
    const entry =
      saved && saved.expiresAt > now ? saved : { count: 0, expiresAt: now + this.options.windowMs };

    if (entry.count >= this.options.maxAttempts) {
      return false;
    }
    entry.count += 1;
    if (entry.count === this.options.maxAttempts) {
      entry.expiresAt = now + this.options.windowMs;
    }
    if (this.entries.size >= CLEANUP_SIZE && now >= this.nextCleanupAt) {
      this.nextCleanupAt = now + CLEANUP_INTERVAL_MS;
      this.removeExpired(now);
    }
    this.entries.set(key, entry);
    return true;
  }

  reset(key: string): void {
    this.entries.delete(key);
  }

  private removeExpired(now: number): void {
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now) {
        this.entries.delete(key);
      }
    }
  }
}
