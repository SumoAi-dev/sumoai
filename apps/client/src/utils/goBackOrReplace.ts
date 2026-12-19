import { router, type Href } from 'expo-router';

// 뒤로 간다. 주소로 바로 들어와서 아래에 쌓인 화면이 없으면, 빈 화면이 되지 않게 fallback 화면으로 바꾼다.
export function goBackOrReplace(fallback: Href) {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace(fallback);
  }
}
