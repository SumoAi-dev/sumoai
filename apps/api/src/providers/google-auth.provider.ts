import { OAuth2Client } from 'google-auth-library';
import type { Env } from '#common/config/env.ts';
import { HttpError } from '#common/errors/http-error.util.ts';

// 구글 ID 토큰에서 꺼낸 사용자 정보
export type GoogleIdentity = {
  // 구글 계정 고유 번호. 이메일은 바뀔 수 있어서 사용자는 이 값으로 찾는다.
  googleSub: string;
  email: string;
  name: string | null;
  picture: string | null;
};

type Deps = { env: Env };

// 앱이 보낸 구글 ID 토큰이 진짜인지 확인한다.
// 구글 공개키로 서명 · 만료 · 발급자(iss) · 우리 앱용인지(aud)를 검사한다. 공개키는 라이브러리가 받아 두고 재사용한다.
export class GoogleAuthProvider {
  private readonly client = new OAuth2Client();
  private readonly clientIds: string[];

  constructor({ env }: Deps) {
    this.clientIds = env.googleClientIds;
  }

  async verifyIdToken(idToken: string): Promise<GoogleIdentity> {
    if (this.clientIds.length === 0) {
      throw new HttpError(
        500,
        'GOOGLE_AUTH_NOT_CONFIGURED',
        '서버에 GOOGLE_CLIENT_IDS 가 설정되지 않았습니다.',
      );
    }

    let payload;
    try {
      const ticket = await this.client.verifyIdToken({ idToken, audience: this.clientIds });
      payload = ticket.getPayload();
    } catch {
      throw new HttpError(401, 'INVALID_GOOGLE_TOKEN', '구글 로그인 정보를 확인하지 못했습니다.');
    }

    // 이메일 확인을 마친 구글 계정만 받는다.
    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      throw new HttpError(401, 'INVALID_GOOGLE_TOKEN', '구글 계정의 이메일을 확인할 수 없습니다.');
    }

    return {
      googleSub: payload.sub,
      email: payload.email,
      name: payload.name ?? null,
      picture: payload.picture ?? null,
    };
  }
}
