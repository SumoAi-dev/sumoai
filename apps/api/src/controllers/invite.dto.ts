import { z } from 'zod';

// makeInviteCode 가 만드는 모양: 영문 · 숫자 · - · _ 10자리
const INVITE_CODE_PATTERN = /^[\w-]{10}$/;

// 주소의 초대 코드. 예) /invites/liEo_Fv8bA
export const inviteParamsSchema = z.object({
  inviteCode: z.string().regex(INVITE_CODE_PATTERN),
});
