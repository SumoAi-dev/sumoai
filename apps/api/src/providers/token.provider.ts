import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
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
  // 토큰을 만들 때의 비밀번호 지문. isCurrentPassword 로 지금 비밀번호와 비교한다.
  passwordFingerprint: string;
};

// 하이브리드 토큰
// - 액세스 토큰: 짧게 사는 JWT. 여기서는 서명 · 만료만 확인하고, 비밀번호가 바뀌었는지는 미들웨어가 DB 를 보고 확인한다.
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

  // passwordHash 는 DB 에 저장된 지금 값을 넘긴다. 비밀번호가 없는 사람(구글 가입)은 null.
  signAccessToken(userId: string, passwordHash: string | null = null): Promise<string> {
    return new SignJWT({ pwd: this.fingerprintPassword(passwordHash) })
      .setProtectedHeader({ alg: ALGORITHM })
      .setSubject(userId)
      .setIssuer(ISSUER)
      .setIssuedAt()
      .setExpirationTime(`${this.accessTokenTtlSeconds}s`)
      .sign(this.secret);
  }

  // 서명이 맞고 만료되지 않았으면 안에 적힌 값을 돌려준다.
  // 요청마다 검사하는 HTTP 와 달리, 한 번만 검사하는 소켓은 만료 시각을 기억해 두어야 한다.
  async readAccessToken(token: string): Promise<VerifiedAccessToken> {
    try {
      const { payload } = await jwtVerify(token, this.secret, {
        issuer: ISSUER,
        algorithms: [ALGORITHM],
      });
      const { sub, exp, pwd } = payload;
      if (!sub || exp === undefined || typeof pwd !== 'string') {
        throw new Error('sub · exp · pwd 중 없는 값이 있음');
      }
      return {
        userId: sub,
        expiresAt: new Date(exp * MS_PER_SECOND),
        passwordFingerprint: pwd,
      };
    } catch {
      throw new HttpError(401, 'AUTH_REQUIRED', '로그인이 필요합니다.');
    }
  }

  // 토큰을 만든 뒤 비밀번호가 바뀌었으면 false. 비밀번호를 바꾸면 전에 나간 액세스 토큰이 모두 막힌다.
  isCurrentPassword(fingerprint: string, passwordHash: string | null): boolean {
    const given = Buffer.from(fingerprint);
    const current = Buffer.from(this.fingerprintPassword(passwordHash));
    return given.length === current.length && timingSafeEqual(given, current);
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

  // 저장된 비밀번호 해시의 지문. 해시는 비밀번호를 다시 정할 때마다 달라지므로 지문도 달라진다.
  // 토큰 안의 값은 누구나 읽을 수 있어서, 비밀 키를 섞어 지문으로 해시를 짐작할 수 없게 한다.
  private fingerprintPassword(passwordHash: string | null): string {
    return createHmac('sha256', this.secret)
      .update(JSON.stringify(['password', passwordHash]))
      .digest('base64url');
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
