import { useRouter, type Href } from 'expo-router';

// 온 곳으로 돌아간다. 링크로 바로 열어서 온 곳이 없으면 fallback 화면으로 간다.
function useGoBack(fallback: Href) {
  const router = useRouter();

  return () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(fallback);
    }
  };
}

export default useGoBack;
