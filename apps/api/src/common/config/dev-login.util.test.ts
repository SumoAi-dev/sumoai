import { describe, expect, it } from 'vitest';
import { resolveDevLoginEnabled } from './dev-login.util.ts';

describe('resolveDevLoginEnabled', () => {
  it('요청하지 않으면 어느 환경이든 꺼진다', () => {
    expect(resolveDevLoginEnabled(false, 'production')).toBe(false);
    expect(resolveDevLoginEnabled(false, undefined)).toBe(false);
  });

  it('개발 환경에서 요청하면 켜진다', () => {
    expect(resolveDevLoginEnabled(true, 'development')).toBe(true);
    expect(resolveDevLoginEnabled(true, undefined)).toBe(true);
  });

  it('운영 환경에서 켜려고 하면 서버가 시작하지 않도록 에러를 던진다', () => {
    expect(() => resolveDevLoginEnabled(true, 'production')).toThrow();
  });
});
