import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // 테스트에서는 실제 DB 에 붙지 않는다. src/common/config/env.ts 의 검사를 통과할 값만 넣어 둔다.
    env: {
      DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
    },
  },
});
