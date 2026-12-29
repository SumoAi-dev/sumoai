import { isValidEmail } from '@sumo-ai/shared';
import { hashPassword } from './password.util.ts';

// 이메일:솔트:해시. 솔트와 해시는 base64url 이라 쉼표 · 콜론이 들어가지 않는다.
const ACCOUNT_PATTERN = /^([^\s:,]+@[^\s:,]+):([\w-]{22}:[\w-]{43})$/;

export type AdminAccount = { email: string; passwordHash: string };

// ADMIN_ACCOUNTS 값을 읽는다. 형식이 틀리면 관리자가 로그인하지 못하는 채로 뜨지 않게 바로 실패한다.
export function parseAdminAccounts(raw: string): AdminAccount[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item !== '')
    .map((item) => {
      const [, email, passwordHash] = ACCOUNT_PATTERN.exec(item) ?? [];
      if (!email || !passwordHash || !isValidEmail(email)) {
        // 값에 비밀번호 해시가 있을 수 있어 그대로 보여 주지 않는다.
        throw new Error(
          'ADMIN_ACCOUNTS 형식이 틀렸습니다. pnpm admin:create 로 만든 값을 넣으세요.',
        );
      }
      return { email: email.toLowerCase(), passwordHash };
    });
}

export async function createAdminAccount(email: string, password: string): Promise<string> {
  return `${email.toLowerCase()}:${await hashPassword(password)}`;
}
