import { randomUUID } from 'node:crypto';
import type {
  AgreedConsent,
  CreateRefreshTokenInput,
  CreateUserInput,
  RefreshTokenRecord,
  User,
} from '#repositories';
import { MemoryVoteRepository } from './memory-vote-repository.util.ts';

// 테스트 전용: 진짜 repository 와 같은 메서드를 메모리로 흉내 낸다. CI 에는 DB 가 없어서 이걸 쓴다.

export class MemoryUserRepository {
  private nextId = 1;
  readonly users = new Map<number, User>();

  async findById(id: number): Promise<User | null> {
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

// 진짜 TransactionRepository 처럼 work 에 저장소 묶음을 넘긴다. 메모리라 되돌리기(롤백)는 하지 않는다.
<<<<<<< HEAD
// voteRepository 를 넘기지 않으면 빈 메모리 투표 저장소를 쓴다.
type MemoryRepositories = {
  userRepository: MemoryUserRepository;
  refreshTokenRepository: MemoryRefreshTokenRepository;
  userConsentRepository: MemoryUserConsentRepository;
  voteRepository: MemoryVoteRepository;
};

export class MemoryTransactionRepository {
  private readonly repositories: MemoryRepositories;

  constructor(
    repositories: Omit<MemoryRepositories, 'voteRepository'> & {
      voteRepository?: MemoryVoteRepository;
    },
  ) {
    this.repositories = {
      ...repositories,
      voteRepository:
        repositories.voteRepository ?? new MemoryVoteRepository(repositories.userRepository),
    };
  }

  run<T>(work: (repositories: MemoryRepositories) => Promise<T>): Promise<T> {
=======
export class MemoryTransactionRepository<R> {
  constructor(private readonly repositories: R) {}

  run<T>(work: (repositories: R) => Promise<T>): Promise<T> {
>>>>>>> origin/develop
    return work(this.repositories);
  }
}
