import { randomUUID } from 'node:crypto';
import type {
  AgreedConsent,
  CreateRefreshTokenInput,
  CreateUserInput,
  RefreshTokenRecord,
  User,
} from '#repositories';

// 테스트 전용: 진짜 repository 와 같은 메서드를 메모리로 흉내 낸다. CI 에는 DB 가 없어서 이걸 쓴다.

export class MemoryUserRepository {
  private nextId = 1n;
  readonly users = new Map<bigint, User>();

  async findById(id: bigint): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async findByProvider(provider: string, providerUserId: string): Promise<User | null> {
    for (const user of this.users.values()) {
      if (
        user.provider === provider &&
        user.providerUserId === providerUserId &&
        user.deletedAt === null
      ) {
        return user;
      }
    }
    return null;
  }

  async create(input: CreateUserInput): Promise<User> {
    const user: User = { id: this.nextId, ...input, deletedAt: null };
    this.nextId += 1n;
    this.users.set(user.id, user);
    return user;
  }

  async updateNickname(id: bigint, nickname: string): Promise<User | null> {
    const user = this.users.get(id);
    if (!user) {
      return null;
    }
    user.nickname = nickname;
    return user;
  }

  async anonymize(id: bigint, now = new Date()): Promise<void> {
    const user = this.users.get(id);
    if (!user) {
      return;
    }
    user.providerUserId = `deleted-${id}`;
    user.nickname = '탈퇴한 사용자';
    user.email = null;
    user.profileImageUrl = null;
    user.deletedAt = now;
  }
}

export class MemoryRefreshTokenRepository {
  readonly records = new Map<string, RefreshTokenRecord>();

  async create(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord> {
    const record: RefreshTokenRecord = {
      id: randomUUID(),
      ...input,
      revokedAt: null,
      createdAt: new Date(),
    };
    this.records.set(record.tokenHash, record);
    return record;
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return this.records.get(tokenHash) ?? null;
  }

  async revoke(tokenHash: string, now = new Date()): Promise<boolean> {
    const record = this.records.get(tokenHash);
    if (!record || record.revokedAt !== null) {
      return false;
    }
    record.revokedAt = now;
    return true;
  }

  async revokeAllForUser(userId: bigint, now = new Date()): Promise<void> {
    for (const record of this.records.values()) {
      if (record.userId === userId && record.revokedAt === null) {
        record.revokedAt = now;
      }
    }
  }
}

export class MemoryUserConsentRepository {
  readonly consentsByUserId = new Map<bigint, AgreedConsent[]>();

  async findAgreedByUserId(userId: bigint): Promise<AgreedConsent[]> {
    return this.consentsByUserId.get(userId) ?? [];
  }

  async createAgreed(userId: bigint, consents: readonly AgreedConsent[]): Promise<void> {
    const saved = this.consentsByUserId.get(userId) ?? [];
    this.consentsByUserId.set(userId, [...saved, ...consents]);
  }
}
