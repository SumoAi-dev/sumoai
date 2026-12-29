import { loadEnv } from '@sumo-ai/config/env';
import { z } from 'zod';
import { parseAdminAccounts } from '#common/utils/admin-account.util.ts';
import { resolveDevLoginEnabled } from './dev-login.util.ts';

// 루트 env/ 폴더의 파일을 읽는다. 도커처럼 환경변수가 이미 들어와 있으면 덮어쓰지 않는다.
loadEnv();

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
  // 신고 관리 화면을 볼 수 있는 이메일. 쉼표로 여러 개. 비우면 개발에서만 시드 재영(user1@example.com)을 허용한다.
  ADMIN_EMAILS: z.string().default(''),
  // 이메일 · 비밀번호로 로그인하는 관리자 계정. pnpm admin:create 로 만든다. 여기 넣은 이메일은 자동으로 관리자다.
  ADMIN_ACCOUNTS: z.string().default(''),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`환경변수가 올바르지 않습니다.\n${z.prettifyError(parsed.error)}`);
}

const adminAccounts = parseAdminAccounts(parsed.data.ADMIN_ACCOUNTS);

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
  devLoginEnabled: resolveDevLoginEnabled(
    parsed.data.DEV_LOGIN_ENABLED === 'true',
    process.env.NODE_ENV,
  ),
  adminAccounts,
  adminEmails: resolveAdminEmails(
    [parsed.data.ADMIN_EMAILS, ...adminAccounts.map(({ email }) => email)].join(','),
    parsed.data.NODE_ENV === 'production',
  ),
};

// 운영에서 목록이 비면 아무도 관리자가 아니다. 개발에서 비면 시드 재영만 연다.
function resolveAdminEmails(raw: string, isProduction: boolean): string[] {
  const listed = raw
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email !== '');
  if (listed.length > 0) {
    return listed;
  }
  return isProduction ? [] : ['user1@example.com'];
}

export type Env = typeof env;
