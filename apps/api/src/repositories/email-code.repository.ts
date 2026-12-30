import type { DbQuery } from '#providers';

export type EmailCodePurpose = 'signup' | 'password_reset';

// email_codes 테이블의 한 줄. 이메일 · 용도마다 한 줄이다.
export type EmailCodeRecord = {
  id: number;
  email: string;
  purpose: EmailCodePurpose;
  codeHash: string;
  attempts: number;
  tokenHash: string | null;
  sentAt: Date;
  expiresAt: Date;
};

export type IssueEmailCodeInput = Pick<
  EmailCodeRecord,
  'email' | 'purpose' | 'codeHash' | 'sentAt' | 'expiresAt'
> & {
  // 마지막으로 보낸 시각이 이때거나 더 전이어야 새로 보낼 수 있다
  resendableSentAt: Date;
};

type Deps = { db: DbQuery };

function toRecord(row: EmailCodeRecord): EmailCodeRecord {
  return {
    id: row.id,
    email: row.email,
    purpose: row.purpose,
    codeHash: row.codeHash,
    attempts: row.attempts,
    tokenHash: row.tokenHash,
    sentAt: row.sentAt,
    expiresAt: row.expiresAt,
  };
}

export class EmailCodeRepository {
  private readonly db: DbQuery;

  constructor({ db }: Deps) {
    this.db = db;
  }

  // 새 번호를 저장한다. 옛 번호 · 틀린 횟수 · 확인표는 지워진다. 방금 보냈으면 저장하지 않고 false.
  // "보낸 지 충분히 지났나"와 저장을 한 번에 하므로, 동시에 여러 번 눌러도 하나만 true 다.
  async issue({ resendableSentAt, ...input }: IssueEmailCodeInput): Promise<boolean> {
    const key = { email: input.email, purpose: input.purpose };
    const count = await this.db.orm.public.EmailCode.where(key)
      .where((row) => row.sentAt.lte(resendableSentAt))
      .updateAndCount({ ...input, attempts: 0, tokenHash: null });
    if (count > 0) {
      return true;
    }
    if (await this.db.orm.public.EmailCode.where(key).first()) {
      return false;
    }
    try {
      await this.db.orm.public.EmailCode.create(input);
      return true;
    } catch (error) {
      // 처음 보내는 요청이 동시에 와서 다른 쪽이 먼저 저장했으면(중복 불가) 방금 보낸 것과 같다
      if (await this.db.orm.public.EmailCode.where(key).first()) {
        return false;
      }
      throw error;
    }
  }

  // 트랜잭션 안에서만 쓴다. 줄을 잠가서, 같은 번호를 동시에 여러 번 넣어 봐도 틀린 횟수를 하나씩 센다.
  async lock(email: string, purpose: EmailCodePurpose): Promise<EmailCodeRecord | null> {
    const row = await this.db.orm.public.EmailCode.where({ email, purpose })
      .forNoKeyUpdate()
      .first();
    return row ? toRecord(row) : null;
  }

  // 트랜잭션 안에서만 쓴다. 확인표가 가리키는 줄을 잠근다.
  async lockByTokenHash(
    tokenHash: string,
    purpose: EmailCodePurpose,
  ): Promise<EmailCodeRecord | null> {
    const row = await this.db.orm.public.EmailCode.where({ tokenHash, purpose })
      .forNoKeyUpdate()
      .first();
    return row ? toRecord(row) : null;
  }

  async updateAttempts(id: number, attempts: number): Promise<void> {
    await this.db.orm.public.EmailCode.where({ id }).updateAll({ attempts });
  }

  // 번호를 맞혔을 때 확인표를 넣는다. expiresAt 은 이제 확인표를 쓸 수 있는 시각이다.
  async markVerified(id: number, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.db.orm.public.EmailCode.where({ id }).updateAll({ tokenHash, expiresAt });
  }

  async delete(id: number): Promise<void> {
    await this.db.orm.public.EmailCode.where({ id }).deleteAll();
  }

  async deleteByEmail(email: string, purpose: EmailCodePurpose): Promise<void> {
    await this.db.orm.public.EmailCode.where({ email, purpose }).deleteAll();
  }
}
