import { describe, expect, it } from 'vitest';
import {
  createAdminAccount,
  parseAdminAccounts,
  verifyAdminPassword,
} from './admin-account.util.ts';

describe('관리자 계정', () => {
  it('만든 값을 다시 읽어 맞는 비밀번호만 통과시킨다', async () => {
    const raw = `${await createAdminAccount('Admin@Example.com', '비밀')}, ${await createAdminAccount('b@example.com', '비밀')}`;
    expect(raw).not.toContain('비밀');
    const [account, other] = parseAdminAccounts(raw);

    expect(account?.email).toBe('admin@example.com');
    expect(account?.hash).not.toBe(other?.hash);
    expect(await verifyAdminPassword(account, '비밀')).toBe(true);
    expect(await verifyAdminPassword(account, '비밀2')).toBe(false);
    expect(await verifyAdminPassword(undefined, '비밀')).toBe(false);
  });

  it('비어 있으면 계정이 없고, 형식이 틀리면 실패한다', () => {
    expect(parseAdminAccounts('')).toEqual([]);
    expect(() => parseAdminAccounts('admin@example.com:1234')).toThrow('ADMIN_ACCOUNTS');
  });
});
