import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Env } from '#common/config/env.ts';
import type { Contract } from '#prisma/contract.d.ts';
import contractJson from '#prisma/contract.json' with { type: 'json' };

export const contract = contractFromJson<Contract>(contractJson);

export function createDb({ env }: { env: Env }) {
  return postgres({ contract, url: env.databaseUrl });
}

export type Db = ReturnType<typeof createDb>;

// 쿼리를 보낼 수 있는 쪽. db 그 자체이거나, db.transaction 안의 tx 다.
// repository 는 이 타입을 받아서, 트랜잭션 안에서도 밖에서도 같은 코드로 쓴다.
export type DbQuery = Pick<Db, 'orm'>;
