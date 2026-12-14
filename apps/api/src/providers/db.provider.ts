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
