import { loadEnv } from '@sumo-ai/config/env';
import type { ExpoConfig } from 'expo/config';

// 환경변수는 모노레포 루트의 env/ 폴더에서 관리한다.
// EXPO_PUBLIC_ 로 시작하는 값은 번들을 만들 때 앱 코드 안에 그대로 들어간다.
loadEnv();

const config: ExpoConfig = {
  name: 'Sumo_AI',
  slug: 'sumo-ai',
  version: '0.1.0',
  scheme: 'sumoai',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  // 스토어 배포 때 쓰는 앱 고유 ID. 한 번 올리면 바꿀 수 없으니 배포 전에 확정한다.
  ios: { bundleIdentifier: 'com.sumoai.app' },
  android: { package: 'com.sumoai.app' },
  plugins: ['expo-router'],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
