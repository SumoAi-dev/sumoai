import type { DbQuery } from '#providers';

// user_consents 테이블. 약관 종류 · 버전마다 한 줄 (userId, type, version 은 중복 불가).
// 약관 버전이 바뀌면 새 버전의 줄이 하나 더 생겨서, 언제 어느 버전에 동의했는지 기록이 남는다.
export type AgreedConsent = {
  type: string;
  version: string;
};

type Deps = { db: DbQuery };

export class UserConsentRepository {
  private readonly db: DbQuery;

  constructor({ db }: Deps) {
    this.db = db;
  }

  async findAgreedByUserId(userId: number): Promise<AgreedConsent[]> {
    const rows = await this.db.orm.public.UserConsent.where({ userId, agreed: true }).all();
    return rows.map((row) => ({ type: row.type, version: row.version }));
  }

  // 여러 약관 동의를 저장한다. 같은 종류 · 버전의 줄이 이미 있으면(다시 동의하거나, 예전에 거절한 경우)
  // 새로 만들지 않고 동의로 바꾼다.
  // 트랜잭션 안에서 사용자 줄을 잠근 뒤(UserRepository.lockActive) 부른다.
  // 그래야 같은 사용자의 동의가 동시에 와도 하나씩 처리되어 (userId, type, version) 중복 오류가 나지 않고,
  // 여러 약관이 모두 저장되거나 모두 저장되지 않는다.
  async createAgreed(
    userId: number,
    consents: readonly AgreedConsent[],
    now = new Date(),
  ): Promise<void> {
    for (const consent of consents) {
      const key = { userId, type: consent.type, version: consent.version };
      const existing = await this.db.orm.public.UserConsent.where(key).first();
      if (existing) {
        await this.db.orm.public.UserConsent.where({ id: existing.id }).update({
          agreed: true,
          agreedAt: now,
        });
      } else {
        await this.db.orm.public.UserConsent.create({ ...key, agreed: true, agreedAt: now });
      }
    }
  }
}
