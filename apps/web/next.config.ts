import { resolve } from 'node:path';
import { loadEnvConfig } from '@next/env';
import { createVanillaExtractPlugin } from '@vanilla-extract/next-plugin';
import type { NextConfig } from 'next';

// 환경변수는 모노레포 루트의 env/ 폴더에서 관리한다.
// 두 번째 인자를 넘기지 않으면 개발 중에도 .env.production 을 읽으므로 NODE_ENV 로 정한다.
loadEnvConfig(resolve(process.cwd(), '../../env'), process.env.NODE_ENV === 'development');

// Turbopack 지원은 기본으로 꺼져 있다(mode: 'off'). 켜지 않으면 next build 에서
// "Styles were unable to be assigned to a file" 오류가 난다.
const withVanillaExtract = createVanillaExtractPlugin({
  unstable_turbopack: { mode: 'auto' },
});

const nextConfig: NextConfig = {
  reactCompiler: true,
  // 워크스페이스 패키지는 .ts 소스를 그대로 내보내므로 Next 가 같이 컴파일하게 한다.
  transpilePackages: ['@sumo-ai/shared'],
  turbopack: {
    root: resolve(process.cwd(), '../..'),
  },
};

export default withVanillaExtract(nextConfig);
