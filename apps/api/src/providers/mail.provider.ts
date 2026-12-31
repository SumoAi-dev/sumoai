import type { Env } from '#common/config/env.ts';
import { HttpError } from '#common/errors/http-error.util.ts';

type Deps = { env: Pick<Env, 'isProduction' | 'resendApiKey' | 'mailFrom'> };

const RESEND_EMAILS_URL = 'https://api.resend.com/emails';
const SEND_TIMEOUT_MS = 10_000;

function sendFailed() {
  return new HttpError(502, 'MAIL_SEND_FAILED', '메일을 보내지 못했어요. 다시 시도해 주세요.');
}

// 메일 보내기. 서비스는 이 클래스만 알면 되고, 어떤 발송 서비스(지금은 Resend)를 쓰는지는 여기서만 정한다.
export class MailProvider {
  private readonly isProduction: boolean;
  private readonly apiKey: string;
  private readonly from: string;

  constructor({ env }: Deps) {
    this.isProduction = env.isProduction;
    this.apiKey = env.resendApiKey;
    this.from = env.mailFrom;
  }

  async sendSignupCode(email: string, code: string): Promise<void> {
    if (!this.apiKey || !this.from) {
      // 인증번호를 로그에 남기는 것은 개발에서만 한다.
      if (this.isProduction) {
        throw new HttpError(500, 'MAIL_NOT_CONFIGURED', '서버에 메일 발송 설정이 없습니다.');
      }
      console.info(`[DEV] 인증번호 ${email}: ${code}`);
      return;
    }

    let res: Response;
    try {
      res = await fetch(RESEND_EMAILS_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.from,
          to: [email],
          subject: '[SUMO_AI] 회원가입 인증번호',
          text: `인증번호: ${code}\n10분 안에 앱에 입력해 주세요.\n요청하지 않았다면 이 메일을 무시해 주세요.`,
        }),
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
      });
    } catch {
      console.error('[mail] 발송 실패: Resend 에 연결하지 못함');
      throw sendFailed();
    }
    if (!res.ok) {
      // 이메일 주소와 인증번호는 남기지 않는다. 403 은 키 · 도메인, 429 는 발송 한도 문제다.
      console.error(`[mail] 발송 실패: Resend 응답 ${res.status}`);
      throw sendFailed();
    }
  }
}
