import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.util.ts';

describe('비밀번호 해시', () => {
  it('같은 비밀번호도 저장하는 값은 매번 다르고, 둘 다 맞다고 확인된다', async () => {
    const [first, second] = await Promise.all([hashPassword('abc12345'), hashPassword('abc12345')]);

    expect(first).not.toBe(second);
    await expect(verifyPassword('abc12345', first)).resolves.toBe(true);
    await expect(verifyPassword('abc12345', second)).resolves.toBe(true);
    await expect(verifyPassword('abc12346', first)).resolves.toBe(false);
  });

  it('저장된 값의 모양이 이상하면 틀린 것으로 본다', async () => {
    await expect(verifyPassword('abc12345', '')).resolves.toBe(false);
    await expect(verifyPassword('abc12345', 'bcrypt$1$2$c2FsdA==$aGFzaA==')).resolves.toBe(false);
  });
});
