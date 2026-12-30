import { afterEach, describe, expect, it, vi } from 'vitest';
import { MailProvider } from './mail.provider.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('MailProvider', () => {
  it('개발에서는 인증번호를 서버 콘솔에 보여 준다', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});

    await new MailProvider({ env: { isProduction: false } }).sendSignupCode('a@b.com', '012345');

    expect(info).toHaveBeenCalledWith('[DEV] 인증번호 a@b.com: 012345');
  });

  it('운영에서는 인증번호를 절대 찍지 않고 에러를 낸다', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});

    await expect(
      new MailProvider({ env: { isProduction: true } }).sendSignupCode('a@b.com', '012345'),
    ).rejects.toMatchObject({ code: 'MAIL_NOT_CONFIGURED' });
    expect(info).not.toHaveBeenCalled();
  });
});
