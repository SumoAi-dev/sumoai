import { loadEnv } from '@sumo-ai/config/env';
import { defineConfig as ormConfig, postgres18, postgresDriver } from '@prisma/orm-postgres/config';
import { definePrismaConfig } from 'prisma/config';

// 루트 env/ 폴더의 파일을 읽는다. 이미 환경변수가 있으면(도커 컨테이너 안) 그 값을 그대로 쓴다.
loadEnv();

export default definePrismaConfig({
  orm: ormConfig({
    contract: {
      path: './src/prisma/contract.prisma',
      requiredCapabilities: [...postgres18, ...postgresDriver],
    },
    db: {
      connection: process.env['DATABASE_URL']!,
    },
  }),
  skills: {
    check: false,
  },
});
