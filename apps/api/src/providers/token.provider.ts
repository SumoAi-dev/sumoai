import { createHash, createHmac, randomBytes } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';
import type { Env } from '#common/config/env.ts';
import { HttpError } from '#common/errors/http-error.util.ts';

const ISSUER = 'sumo-ai-api';
const ALGORITHM = 'HS256';
const REFRESH_TOKEN_BYTES = 32;
const MS_PER_SECOND = 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

type Deps = { env: Env };

// 리프레시 토큰은 원본은 앱에만 주고, 서버에는 해시만 저장한다.
// DB 가 새어 나가도 해시로는 토큰을 되살릴 수 없다.
export type IssuedRefreshToken = {
  token: string;
  tokenHash: string;
  expiresAt: Date;
};

// 액세스 토큰을 검사해서 꺼낸 값
export type VerifiedAccessToken = {
  userId: string;
  expiresAt: Date;
};

// 하이브리드 토큰
// - 액세스 토큰: 짧게 사는 JWT. 서버는 DB 를 보지 않고 서명 · 만료만 확인한다.
// - 리프레시 토큰: 오래 사는 무작위 문자열. 서버에 저장해 두고, 로그아웃하면 지운다.
export class TokenProvider {
  private readonly secret: Uint8Array;
  private readonly accessTokenTtlSeconds: number;
  private readonly refreshTokenTtlDays: number;

  constructor({ env }: Deps) {
    this.secret = new TextEncoder().encode(env.jwtAccessSecret);
    this.accessTokenTtlSeconds = env.accessTokenTtlSeconds;
    this.refreshTokenTtlDays = env.refreshTokenTtlDays;
  }

  get accessTokenExpiresIn() {
    return this.accessTokenTtlSeconds;
  }

  signAccessToken(userId: string): Promise<string> {
    return new SignJWT()
      .setProtectedHeader({ alg: ALGORITHM })
      .setSubject(userId)
      .setIssuer(ISSUER)
      .setIssuedAt()
      .setExpirationTime(`${this.accessTokenTtlSeconds}s`)
      .sign(this.secret);
  }

  // 서명이 맞고 만료되지 않았으면 userId 를 돌려준다.
  async verifyAccessToken(token: string): Promise<string> {
    const { userId } = await this.readAccessToken(token);
    return userId;
  }

  // verifyAccessToken 과 같은 검사를 하고, 언제 만료되는지도 돌려준다.
  // 요청마다 검사하는 HTTP 와 달리, 한 번만 검사하는 소켓은 만료 시각을 기억해 두어야 한다.
  async readAccessToken(token: string): Promise<VerifiedAccessToken> {
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        issuer: ISSUER,
        algorithms: [ALGORITHM],
      });
      if (!payload.sub || payload.exp === undefined) {
        throw new Error('sub 또는 exp 없음');
      }
      return { userId: payload.sub, expiresAt: new Date(payload.exp * MS_PER_SECOND) };
    } catch {
      throw new HttpError(401, 'AUTH_REQUIRED', '로그인이 필요합니다.');
    }
  }

  issueRefreshToken(now = new Date()): IssuedRefreshToken {
    const token = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    return {
      token,
      tokenHash: this.hashRefreshToken(token),
      expiresAt: new Date(now.getTime() + this.refreshTokenTtlDays * MS_PER_DAY),
    };
  }

  hashRefreshToken(token: string): string {
    return this.hashToken(token);
  }

  // 한 번만 쓰는 확인표 (예: 이메일 확인을 마쳤다는 표). 원본은 앱에만 주고 서버에는 해시만 저장한다.
  issueOneTimeToken(): { token: string; tokenHash: string } {
    const token = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
    return { token, tokenHash: this.hashToken(token) };
  }

  hashOneTimeToken(token: string): string {
    return this.hashToken(token);
  }

  // 인증번호는 100만 가지뿐이라, 그냥 해시하면 DB 가 새어 나갔을 때 모두 대입해서 알아낼 수 있다.
  // 그래서 서버만 아는 비밀 키를 섞는다(HMAC). 이메일 · 용도도 섞어서 다른 곳에 옮겨 쓸 수 없게 한다.
  hashEmailCode(input: { email: string; purpose: string; code: string }): string {
    return createHmac('sha256', this.secret)
      .update(JSON.stringify(['email-code', input.purpose, input.email, input.code]))
      .digest('hex');
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
