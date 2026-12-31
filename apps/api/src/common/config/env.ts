import { loadEnv } from '@sumo-ai/config/env';
import { z } from 'zod';
import { resolveDevLoginEnabled } from './dev-login.util.ts';

// 루트 env/ 폴더의 파일을 읽는다. 도커처럼 환경변수가 이미 들어와 있으면 덮어쓰지 않는다.
loadEnv();

// 예) AB:CD:… (두 자리 32개)
const SHA256_FINGERPRINT_PATTERN = /^[0-9A-F]{2}(:[0-9A-F]{2}){31}$/;

// 값이 빠졌거나 형식이 틀리면 서버를 띄우기 전에 바로 실패하게 한다.
const schema = z.object({
  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.url().default('http://localhost:8081'),
  DATABASE_URL: z.string().min(1),
  NODE_ENV: z.string().default('development'),
  // 구글 ID 토큰의 aud(어느 앱용인지)로 허용할 OAuth 클라이언트 ID. 쉼표로 여러 개 (웹 · Android · iOS).
  // 비어 있으면 서버는 뜨지만 구글 로그인 요청은 실패한다.
  GOOGLE_CLIENT_IDS: z.string().default(''),
  // 액세스 토큰(JWT) 서명 키. 노출되면 누구나 토큰을 만들 수 있으므로 32자 이상 무작위 값으로 둔다.
  JWT_ACCESS_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  // 개발용 로그인. 로컬 개발에서만 true 로 둔다 (common/config/dev-login.util.ts 참고). 비우면 꺼짐
  DEV_LOGIN_ENABLED: z.enum(['true', 'false', '']).default('false'),
  // 앱 서명 키의 SHA-256. 쉼표로 여러 개 (EAS · Play 스토어). 비어 있으면 초대 링크가 앱으로 바로 열리지 않는다.
  ANDROID_CERT_SHA256: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((fingerprint) => fingerprint.trim().toUpperCase())
        .filter((fingerprint) => fingerprint !== ''),
    )
    .pipe(z.array(z.string().regex(SHA256_FINGERPRINT_PATTERN))),
  // 초대 안내 페이지의 "앱 설치하기" 주소. 비우면 버튼이 나오지 않는다.
  APP_INSTALL_URL: z.union([z.literal(''), z.url({ protocol: /^https$/ })]).default(''),
  // Resend(메일 발송) API 키와 보내는 주소. 비어 있으면 개발에서는 인증번호를 콘솔에 찍고, 운영에서는 에러를 낸다.
  RESEND_API_KEY: z.string().default(''),
  MAIL_FROM: z.string().default(''),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`환경변수가 올바르지 않습니다.\n${z.prettifyError(parsed.error)}`);
}

// 다른 코드는 process.env 대신 컨테이너에 등록된 env 를 주입받아 쓴다.
export const env = {
  port: parsed.data.API_PORT,
  webOrigin: parsed.data.WEB_ORIGIN,
  databaseUrl: parsed.data.DATABASE_URL,
  isProduction: parsed.data.NODE_ENV === 'production',
  googleClientIds: parsed.data.GOOGLE_CLIENT_IDS.split(',')
    .map((id) => id.trim())
    .filter((id) => id !== ''),
  jwtAccessSecret: parsed.data.JWT_ACCESS_SECRET,
  accessTokenTtlSeconds: parsed.data.ACCESS_TOKEN_TTL_SECONDS,
  refreshTokenTtlDays: parsed.data.REFRESH_TOKEN_TTL_DAYS,
  androidCertFingerprints: parsed.data.ANDROID_CERT_SHA256,
  appInstallUrl: parsed.data.APP_INSTALL_URL || null,
  devLoginEnabled: resolveDevLoginEnabled(
    parsed.data.DEV_LOGIN_ENABLED === 'true',
    process.env.NODE_ENV,
  ),
  resendApiKey: parsed.data.RESEND_API_KEY,
  mailFrom: parsed.data.MAIL_FROM,
};

export type Env = typeof env;
