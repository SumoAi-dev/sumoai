import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: 'src/main.ts',
  platform: 'node',
  format: 'esm',
  deps: {
    // 워크스페이스 패키지(@sumo-ai/*)는 .ts 소스를 그대로 내보내므로 결과물 안에 같이 묶는다.
    alwaysBundle: [/^@sumo-ai\//],
    onlyBundle: false,
  },
});
