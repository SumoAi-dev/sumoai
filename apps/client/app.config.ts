import { loadEnv } from '@sumo-ai/config/env';
import type { ExpoConfig } from 'expo/config';

// 환경변수는 모노레포 루트의 env/ 폴더에서 관리한다.
// EXPO_PUBLIC_ 로 시작하는 값은 번들을 만들 때 앱 코드 안에 그대로 들어간다.
loadEnv();

// 초대 링크(<주소>/invite/<초대 코드>)를 누르면 앱이 열리게 한다. 주소는 빌드할 때 앱에 들어가서 바꾸면 다시 빌드해야 한다.
// Android 는 https 주소만 확인해 주므로 로컬 주소(http)면 넣지 않는다.
const webUrl = new URL(process.env.EXPO_PUBLIC_WEB_URL ?? 'http://localhost:8081');
const androidIntentFilters: NonNullable<ExpoConfig['android']>['intentFilters'] =
  webUrl.protocol === 'https:'
    ? [
        {
          action: 'VIEW',
          autoVerify: true,
          data: [{ scheme: 'https', host: webUrl.host, pathPrefix: '/invite/' }],
          category: ['BROWSABLE', 'DEFAULT'],
        },
      ]
    : [];

const config: ExpoConfig = {
  name: 'Sumo_AI',
  slug: 'sumo-ai',
  // EAS(앱 빌드 서비스)의 @aisumo/sumo-ai 프로젝트와 연결한다. 비밀 값이 아니다.
  owner: 'aisumo',
  version: '0.1.0',
  scheme: 'sumoai',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  // 스토어 배포 때 쓰는 앱 고유 ID. 한 번 올리면 바꿀 수 없으니 배포 전에 확정한다.
  ios: { bundleIdentifier: 'com.sumoai.app' },
  android: { package: 'com.sumoai.app', intentFilters: androidIntentFilters },
  // 개발 중 브라우저로 빠르게 확인하는 용도. 최종 확인은 폰·에뮬레이터에서 한다.
  // output 'single': 페이지마다 HTML 을 미리 만들지 않고, 브라우저에서 바로 그리는 앱 하나로 만든다.
  web: { bundler: 'metro', output: 'single' },
  plugins: [
    'expo-router',
    'expo-font',
    // 저장한 로그인이 Android 백업에 들어가지 않게 한다. 얼굴 인식은 쓰지 않아서 권한 문구를 넣지 않는다.
    ['expo-secure-store', { faceIDPermission: false }],
  ],
  extra: { eas: { projectId: 'd2a10952-2e44-4a1b-b3a6-6f6e36c68294' } },
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
