import { normalizeEmail } from '@sumo-ai/shared';

// 가입을 마치기 전까지 화면 사이에 들고 다니는 값. 비밀번호가 있으므로 메모리에만 두고 기기에 저장하지 않는다.
export interface SignupDraft {
  name: string;
  // normalizeEmail 로 다듬은 값
  email: string;
  password: string;
  // 인증번호가 만료되는 시각 · 다시 보낼 수 있는 시각 (이 기기 시계, 밀리초)
  codeExpiresAt: number;
  resendAt: number;
  // 5번 틀려서 시간이 남았어도 못 쓰는 번호. 화면을 나갔다 와도 기억한다.
  isCodeVoid: boolean;
  // 인증번호를 확인하면 받는 확인표. 있으면 약관 동의만 남았다.
  signupToken: string | null;
}

export type SignupStep = 'sendCode' | 'enterCode' | 'agreeTerms';

// 회원가입 화면에서 「다음」을 눌렀을 때 갈 곳.
// 뒤로 돌아와 이름 · 비밀번호만 고쳤으면 인증번호를 다시 보내지 않고 하던 곳으로 간다.
export function nextSignupStep(draft: SignupDraft | null, email: string, now: number): SignupStep {
  if (!draft || draft.email !== normalizeEmail(email)) {
    return 'sendCode';
  }
  if (draft.signupToken !== null) {
    return 'agreeTerms';
  }
  return draft.codeExpiresAt > now ? 'enterCode' : 'sendCode';
}

// 582 → '9:42'
export function formatRemainingTime(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
