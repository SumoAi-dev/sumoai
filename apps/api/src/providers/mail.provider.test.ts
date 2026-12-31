import { afterEach, describe, expect, it, vi } from 'vitest';
import { MailProvider } from './mail.provider.ts';

const NO_KEY = { resendApiKey: '', mailFrom: '' };
const WITH_KEY = {
  isProduction: true,
  resendApiKey: 're_test',
  mailFrom: 'SUMO_AI <noreply@mail.sumo.ai.kr>',
};

// 진짜 Resend 를 부르지 않게 fetch 를 바꿔 둔다
function mockFetch(respond: () => Promise<Response>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(respond);
}

function mockConsole() {
  return [
    vi.spyOn(console, 'info').mockImplementation(() => {}),
    vi.spyOn(console, 'error').mockImplementation(() => {}),
  ];
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('MailProvider', () => {
  it('개발에서 키가 없으면 인증번호를 서버 콘솔에 보여 준다', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    const fetchMock = mockFetch(async () => new Response());

    await new MailProvider({ env: { isProduction: false, ...NO_KEY } }).sendSignupCode(
      'a@b.com',
      '012345',
    );

    expect(info).toHaveBeenCalledWith('[DEV] 인증번호 a@b.com: 012345');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('운영에서 키가 없으면 인증번호를 절대 찍지 않고 에러를 낸다', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});

    await expect(
      new MailProvider({ env: { isProduction: true, ...NO_KEY } }).sendSignupCode(
        'a@b.com',
        '012345',
      ),
    ).rejects.toMatchObject({ code: 'MAIL_NOT_CONFIGURED' });
    expect(info).not.toHaveBeenCalled();
  });

  it('키가 있으면 Resend 로 보내고 인증번호를 로그에 남기지 않는다', async () => {
    const logs = mockConsole();
    const fetchMock = mockFetch(async () => Response.json({ id: 'mail-1' }));

    await new MailProvider({ env: { ...WITH_KEY, isProduction: false } }).sendSignupCode(
      'a@b.com',
      '012345',
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer re_test');
    const body = await new Response(init?.body).json();
    expect(body).toMatchObject({
      from: WITH_KEY.mailFrom,
      to: ['a@b.com'],
      text: expect.stringContaining('인증번호: 012345'),
    });
    for (const log of logs) {
      expect(log).not.toHaveBeenCalled();
    }
  });

  it.each([
    ['Resend 가 거절하면', async () => new Response(null, { status: 403 })],
    ['연결하지 못하면', () => Promise.reject(new TypeError('fetch failed'))],
  ])('%s 502 를 내고 이메일 · 인증번호를 로그에 남기지 않는다', async (_, respond) => {
    const logs = mockConsole();
    mockFetch(respond);

    await expect(
      new MailProvider({ env: WITH_KEY }).sendSignupCode('a@b.com', '012345'),
    ).rejects.toMatchObject({ status: 502, code: 'MAIL_SEND_FAILED' });

    const logged = JSON.stringify(logs.flatMap((log) => log.mock.calls));
    expect(logged).not.toContain('012345');
    expect(logged).not.toContain('a@b.com');
  });
});
