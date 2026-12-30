// 관리자 계정 만들기. 루트에서 `pnpm seed:admin` 으로 실행한다.
// env 의 ADMIN_EMAIL · ADMIN_PASSWORD · ADMIN_NAME 을 읽는다. 비밀번호는 화면에 찍지 않는다.
// 이미 있는 이메일 계정이면 물어본 뒤 관리자로 바꾸고 비밀번호를 ADMIN_PASSWORD 로 다시 정한다.
import { createInterface } from 'node:readline/promises';
import { normalizeEmail } from '@sumo-ai/shared';
import { Client } from 'pg';
import { env } from '#common/config/env.ts';
import { maskEmail } from '#common/utils/mask-email.util.ts';
import { createDb } from '#providers';
import { TransactionRepository, UserRepository } from '#repositories';
import { AdminAccountService } from '#services';

async function confirm(question: string): Promise<boolean> {
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  try {
    // 답을 입력할 수 없는 곳(CI 등)에서는 입력이 바로 닫힌다. 기다리지 않고 취소로 본다.
    const closed = new Promise<string>((resolve) => {
      readline.once('close', () => resolve(''));
    });
    const answer = await Promise.race([readline.question(`${question} (y/N) `), closed]);
    return answer.trim().toLowerCase() === 'y';
  } finally {
    readline.close();
  }
}

const { ADMIN_EMAIL = '', ADMIN_PASSWORD = '', ADMIN_NAME = '' } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !ADMIN_NAME) {
  console.error('env 에 ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME 을 모두 넣어 주세요.');
  process.exit(1);
}

const email = maskEmail(normalizeEmail(ADMIN_EMAIL));
const { host, database } = new Client({ connectionString: env.databaseUrl });
console.log(`[seed:admin] DB: ${host}/${database}`);

const db = createDb({ env });
try {
  const result = await new AdminAccountService({
    userRepository: new UserRepository({ db }),
    transactionRepository: new TransactionRepository({ db }),
  }).prepare({
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    name: ADMIN_NAME,
    confirmExisting: (role) =>
      confirm(
        role === 'admin'
          ? `${email} 은 이미 관리자입니다. 비밀번호를 다시 정하고 로그인을 모두 끊을까요?`
          : `${email} 은 일반 계정입니다. 관리자로 바꾸고 비밀번호를 다시 정할까요? 로그인은 모두 끊기고, 열려 있는 채팅은 토큰이 만료될 때(기본 1시간 안) 끊깁니다.`,
      ),
  });
  console.log(
    result === 'cancelled'
      ? '[seed:admin] 취소했습니다. 바뀐 것이 없습니다.'
      : `[seed:admin] 관리자 계정 준비됨: ${email}`,
  );
} catch (error) {
  console.error('[seed:admin] 실패:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db.close();
}
