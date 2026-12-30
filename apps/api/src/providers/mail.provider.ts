import type { Env } from '#common/config/env.ts';
import { HttpError } from '#common/errors/http-error.util.ts';

type Deps = { env: Pick<Env, 'isProduction'> };

// 메일 보내기. 서비스는 이 클래스만 알면 되고, 어떤 발송 서비스를 쓰는지는 여기서만 정한다.
// TODO: 배포 전에 메일 발송 서비스(Resend)를 연결한다. 그때까지 운영에서는 보내지 못하고 에러가 난다.
export class MailProvider {
  private readonly isProduction: boolean;

  constructor({ env }: Deps) {
    this.isProduction = env.isProduction;
  }

  async sendSignupCode(email: string, code: string): Promise<void> {
    // 인증번호를 로그에 남기는 것은 개발에서만 한다.
    if (this.isProduction) {
      throw new HttpError(500, 'MAIL_NOT_CONFIGURED', '서버에 메일 발송 설정이 없습니다.');
    }
    console.info(`[DEV] 인증번호 ${email}: ${code}`);
  }
}
