import type { DbQuery } from '#providers';

// refresh_tokens 테이블의 한 줄. 원본 토큰은 저장하지 않고 sha256 해시만 저장한다.
export type RefreshTokenRecord = {
  id: string;
  userId: number;
  tokenHash: string;
  expiresAt: Date;
  // 폐기(사용 · 로그아웃 · 도난 감지)된 시각. 지우지 않고 남겨 두어야 다시 쓰인 것을 알아챌 수 있다.
  revokedAt: Date | null;
  createdAt: Date;
};

export type CreateRefreshTokenInput = Pick<
  RefreshTokenRecord,
  'userId' | 'tokenHash' | 'expiresAt'
>;

type Deps = { db: DbQuery };

function toRecord(row: RefreshTokenRecord): RefreshTokenRecord {
  return {
    id: row.id,
    userId: row.userId,
    tokenHash: row.tokenHash,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
  };
}

export class RefreshTokenRepository {
  private readonly db: DbQuery;

  constructor({ db }: Deps) {
    this.db = db;
  }

  async create(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord> {
    const row = await this.db.orm.public.RefreshToken.create(input);
    return toRecord(row);
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const row = await this.db.orm.public.RefreshToken.where({ tokenHash }).first();
    return row ? toRecord(row) : null;
  }

  // 아직 폐기되지 않은 토큰이면 폐기하고 true. 이미 폐기됐거나 없으면 false.
  // 조건(revoked_at IS NULL)과 변경을 한 번에 하므로, 같은 토큰으로 동시에 두 번 와도 한쪽만 true 다.
  async revoke(tokenHash: string, now = new Date()): Promise<boolean> {
    const count = await this.db.orm.public.RefreshToken.where({ tokenHash })
      .where((token) => token.revokedAt.isNull())
      .updateAndCount({ revokedAt: now });
    return count > 0;
  }

  // 도난이 의심될 때 이 사용자의 살아 있는 토큰을 모두 폐기한다 (모든 기기 로그아웃)
  async revokeAllForUser(userId: number, now = new Date()): Promise<void> {
    await this.db.orm.public.RefreshToken.where({ userId })
      .where((token) => token.revokedAt.isNull())
      .updateAll({ revokedAt: now });
  }
}
