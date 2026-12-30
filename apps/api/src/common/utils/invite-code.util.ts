// 초대 코드 10자리 영문 + 숫자 / - + _구성

import { randomBytes } from 'node:crypto';
const INVITE_CODE_BYTES = 7;

export function makeInviteCode() {
  const code = randomBytes(INVITE_CODE_BYTES).toString('base64url');
  return code;
}
