import type { Db } from '#providers';

// user_consents 테이블에서 동의한 약관만 읽는다.
export type AgreedConsent = {
  type: string;
  version: string;
};

type Deps = { db: Db };

export class UserConsentRepository {
  private readonly db: Db;

  constructor({ db }: Deps) {
    this.db = db;
  }

  async findAgreedByUserId(userId: bigint): Promise<AgreedConsent[]> {
    const rows = await this.db.orm.public.UserConsent.where({ userId, agreed: true }).all();
    return rows.map((row) => ({ type: row.type, version: row.version }));
  }
}
