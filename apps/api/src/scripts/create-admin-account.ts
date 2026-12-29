import { randomBytes } from 'node:crypto';
import { createAdminAccount, parseAdminAccounts } from '#common/utils/admin-account.util.ts';

// 관리자 계정 한 개를 만든다. 비밀번호는 추측할 수 없게 무작위로 만들고 여기서 한 번만 보여 준다.
//   pnpm admin:create admin@example.com
const PASSWORD_BYTES = 15;

const [email = ''] = process.argv.slice(2);
const password = randomBytes(PASSWORD_BYTES).toString('base64url');
const account = await createAdminAccount(email, password);
// 이메일이 잘못됐으면 여기서 실패한다.
parseAdminAccounts(account);

console.log(`비밀번호 (다시 볼 수 없으니 지금 보관하세요): ${password}`);
console.log(`env 파일에 넣을 값 (여러 명이면 쉼표로 잇기):\nADMIN_ACCOUNTS=${account}`);
