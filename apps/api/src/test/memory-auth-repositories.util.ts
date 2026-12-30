import { randomUUID } from 'node:crypto';
import type {
  AgreedConsent,
  CreateRefreshTokenInput,
  CreateUserInput,
  EmailCodePurpose,
  EmailCodeRecord,
  IssueEmailCodeInput,
  RefreshTokenRecord,
  User,
  UserWithPassword,
} from '#repositories';

// 테스트 전용: 진짜 repository 와 같은 메서드를 메모리로 흉내 낸다. CI 에는 DB 가 없어서 이걸 쓴다.

export class MemoryUserRepository {
  private nextId = 1;
  readonly users = new Map<number, UserWithPassword>();

  async findById(id: number): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async findByIdWithPassword(id: number): Promise<UserWithPassword | null> {
    return this.users.get(id) ?? null;
  }

  async findByIds(ids: readonly number[]): Promise<User[]> {
    return ids.flatMap((id) => this.users.get(id) ?? []);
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

  async findByEmail(email: string): Promise<UserWithPassword | null> {
    return (
      [...this.users.values()].find((user) => user.email === email && user.deletedAt === null) ??
      null
    );
  }

  async create({ passwordHash, ...input }: CreateUserInput): Promise<User> {
    // 진짜 DB 처럼 같은 이메일은 두 번 저장할 수 없다
    if (input.email !== null && (await this.findByEmail(input.email))) {
      throw new Error('duplicate key value violates unique constraint "users_email_key"');
    }
    const user: UserWithPassword = {
      id: this.nextId,
      ...input,
      passwordHash: passwordHash ?? null,
      deletedAt: null,
      suspendedAt: null,
      role: 'user',
    };
    this.nextId += 1;
    this.users.set(user.id, user);
    return user;
  }

  async findActiveSeedUsers(prefix: string, limit: number): Promise<User[]> {
    return [...this.users.values()]
      .filter(
        (user) => user.deletedAt === null && (user.providerUserId?.startsWith(prefix) ?? false),
      )
      .toSorted((a, b) => a.id - b.id)
      .slice(0, limit);
  }

  // 메모리에서는 잠글 것이 없다. 탈퇴하지 않은 사용자만 돌려준다.
  async lockActive(id: number): Promise<User | null> {
    const user = this.users.get(id);
    return user && user.deletedAt === null ? user : null;
  }

  async makeAdmin(id: number, passwordHash: string): Promise<void> {
    const user = this.users.get(id);
    if (user) {
      user.role = 'admin';
      user.passwordHash = passwordHash;
    }
  }

  async updateNickname(id: number, nickname: string): Promise<User | null> {
    const user = this.users.get(id);
    if (!user || user.deletedAt !== null) {
      return null;
    }
    user.nickname = nickname;
    return user;
  }

  async anonymize(id: number, now = new Date()): Promise<void> {
    const user = this.users.get(id);
    if (!user) {
      return;
    }
    user.providerUserId = null;
    user.nickname = null;
    user.email = null;
    user.passwordHash = null;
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

  async revokeAllForUser(userId: number, now = new Date()): Promise<void> {
    for (const record of this.records.values()) {
      if (record.userId === userId && record.revokedAt === null) {
        record.revokedAt = now;
      }
    }
  }
}

export class MemoryUserConsentRepository {
  readonly consentsByUserId = new Map<number, AgreedConsent[]>();

  async findAgreedByUserId(userId: number): Promise<AgreedConsent[]> {
    return this.consentsByUserId.get(userId) ?? [];
  }

  // 진짜 저장소처럼 같은 종류 · 버전은 한 번만 남긴다
  async createAgreed(userId: number, consents: readonly AgreedConsent[]): Promise<void> {
    const saved = this.consentsByUserId.get(userId) ?? [];
    const added = consents.filter(
      (consent) =>
        !saved.some((item) => item.type === consent.type && item.version === consent.version),
    );
    this.consentsByUserId.set(userId, [...saved, ...added]);
  }
}

export class MemoryEmailCodeRepository {
  private nextId = 1;
  readonly records = new Map<string, EmailCodeRecord>();

  private key(email: string, purpose: EmailCodePurpose): string {
    return `${purpose}:${email}`;
  }

  private findById(id: number): EmailCodeRecord | undefined {
    return [...this.records.values()].find((record) => record.id === id);
  }

  async issue({ resendableSentAt, ...input }: IssueEmailCodeInput): Promise<boolean> {
    const key = this.key(input.email, input.purpose);
    const saved = this.records.get(key);
    if (saved && saved.sentAt > resendableSentAt) {
      return false;
    }
    this.records.set(key, {
      id: saved?.id ?? this.nextId++,
      ...input,
      attempts: 0,
      tokenHash: null,
    });
    return true;
  }

  async lock(email: string, purpose: EmailCodePurpose): Promise<EmailCodeRecord | null> {
    return this.records.get(this.key(email, purpose)) ?? null;
  }

  async lockByTokenHash(
    tokenHash: string,
    purpose: EmailCodePurpose,
  ): Promise<EmailCodeRecord | null> {
    return (
      [...this.records.values()].find(
        (record) => record.tokenHash === tokenHash && record.purpose === purpose,
      ) ?? null
    );
  }

  async updateAttempts(id: number, attempts: number): Promise<void> {
    const record = this.findById(id);
    if (record) {
      record.attempts = attempts;
    }
  }

  async markVerified(id: number, tokenHash: string, expiresAt: Date): Promise<void> {
    const record = this.findById(id);
    if (record) {
      record.tokenHash = tokenHash;
      record.expiresAt = expiresAt;
    }
  }

  async delete(id: number): Promise<void> {
    const record = this.findById(id);
    if (record) {
      this.records.delete(this.key(record.email, record.purpose));
    }
  }

  async deleteByEmail(email: string, purpose: EmailCodePurpose): Promise<void> {
    this.records.delete(this.key(email, purpose));
  }
}

// 진짜 TransactionRepository 처럼 work 에 저장소 묶음을 넘긴다. 메모리라 되돌리기(롤백)는 하지 않는다.
export class MemoryTransactionRepository<R> {
  constructor(private readonly repositories: R) {}

  run<T>(work: (repositories: R) => Promise<T>): Promise<T> {
    return work(this.repositories);
  }
}
