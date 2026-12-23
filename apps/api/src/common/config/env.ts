import { loadEnv } from '@sumo-ai/config/env';
import { z } from 'zod';

// 루트 env/ 폴더의 파일을 읽는다. 도커처럼 환경변수가 이미 들어와 있으면 덮어쓰지 않는다.
loadEnv();

// 값이 빠졌거나 형식이 틀리면 서버를 띄우기 전에 바로 실패하게 한다.
const schema = z.object({
  API_PORT: z.coerce.number().int().positive().default(4000),
  WEB_ORIGIN: z.url().default('http://localhost:8081'),
  DATABASE_URL: z.string().min(1),
  NODE_ENV: z.string().default('development'),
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
};

export type Env = typeof env;
