import type { Db } from '#providers';

// user_consents 테이블. 동의할 때마다 한 줄씩 쌓는다 (언제 어느 버전에 동의했는지 기록이 남는다).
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

  // 여러 약관 동의를 한 번에 저장한다. 하나라도 실패하면 모두 저장하지 않는다.
  async createAgreed(
    userId: bigint,
    consents: readonly AgreedConsent[],
    now = new Date(),
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const consent of consents) {
        await tx.orm.public.UserConsent.create({
          userId,
          type: consent.type,
          version: consent.version,
          agreed: true,
          agreedAt: now,
        });
      }
    });
  }
}
