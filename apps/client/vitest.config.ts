import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // tsconfig 의 paths(@/*) 를 그대로 쓴다.
    tsconfigPaths: true,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
  },
});
