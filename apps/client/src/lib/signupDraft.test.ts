import { describe, expect, it } from 'vitest';
import { formatRemainingTime, nextSignupStep, type SignupDraft } from '@/lib/signupDraft';

const draft: SignupDraft = {
  name: '재영',
  email: 'jae@example.com',
  password: 'password123',
  codeExpiresAt: 1000,
  resendAt: 100,
  isCodeVoid: false,
  signupToken: null,
};

describe('nextSignupStep', () => {
  it('처음이거나 이메일을 바꿨으면 인증번호를 보낸다', () => {
    expect(nextSignupStep(null, 'jae@example.com', 0)).toBe('sendCode');
    expect(nextSignupStep(draft, 'other@example.com', 0)).toBe('sendCode');
    expect(nextSignupStep({ ...draft, signupToken: 't' }, 'other@example.com', 0)).toBe('sendCode');
  });

  it('같은 이메일로 보낸 번호가 살아 있으면 다시 보내지 않는다', () => {
    expect(nextSignupStep(draft, ' JAE@example.com ', 999)).toBe('enterCode');
    expect(nextSignupStep(draft, 'jae@example.com', 1000)).toBe('sendCode');
  });

  it('이메일 확인을 마쳤으면 약관 동의로 간다', () => {
    expect(nextSignupStep({ ...draft, signupToken: 't' }, 'jae@example.com', 5000)).toBe(
      'agreeTerms',
    );
  });
});

it('남은 시간을 분:초로 보여 준다', () => {
  expect([600, 582, 60, 9, 0].map(formatRemainingTime)).toEqual([
    '10:00',
    '9:42',
    '1:00',
    '0:09',
    '0:00',
  ]);
});
