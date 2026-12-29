import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify<string, Buffer, number, Buffer>(scrypt);
const KEY_BYTES = 32;
const SALT_BYTES = 16;
// 이메일:솔트:해시. 솔트와 해시는 base64url 이라 쉼표 · 콜론이 들어가지 않는다.
const ACCOUNT_PATTERN = /^([^\s:,]+@[^\s:,]+):([\w-]{22}):([\w-]{43})$/;

export type AdminAccount = { email: string; salt: string; hash: string };

// ADMIN_ACCOUNTS 값을 읽는다. 형식이 틀리면 관리자가 로그인하지 못하는 채로 뜨지 않게 바로 실패한다.
export function parseAdminAccounts(raw: string): AdminAccount[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')
    .map((item) => {
      const [, email, salt, hash] = ACCOUNT_PATTERN.exec(item) ?? [];
      if (!email || !salt || !hash) {
        // 값에 비밀번호 해시가 있을 수 있어 그대로 보여 주지 않는다.
        throw new Error(
          'ADMIN_ACCOUNTS 형식이 틀렸습니다. pnpm admin:create 로 만든 값을 넣으세요.',
        );
      }
      return { email: email.toLowerCase(), salt, hash };
    });
}

export async function createAdminAccount(email: string, password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const hash = await scryptAsync(password, salt, KEY_BYTES);
  return `${email.toLowerCase()}:${salt.toString('base64url')}:${hash.toString('base64url')}`;
}

// 계정이 없어도 같은 계산을 한다. 응답 시간으로 관리자 이메일을 알아낼 수 없게 한다.
export async function verifyAdminPassword(
  account: AdminAccount | undefined,
  password: string,
): Promise<boolean> {
  const salt = account ? Buffer.from(account.salt, 'base64url') : Buffer.alloc(SALT_BYTES);
  const expected = account ? Buffer.from(account.hash, 'base64url') : Buffer.alloc(KEY_BYTES);
  const actual = await scryptAsync(password, salt, KEY_BYTES);
  return timingSafeEqual(actual, expected) && account !== undefined;
}
