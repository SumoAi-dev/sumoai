import type { RefreshTokenStorage } from '@/lib/tokenStore';

// 웹: 저장하지 않는다. 브라우저 저장소(localStorage)는 페이지의 모든 스크립트가 읽을 수 있어서
// 리프레시 토큰을 두기에 안전하지 않다. 그래서 새로고침하면 다시 로그인한다.
export const refreshTokenStorage: RefreshTokenStorage = {
  load: () => Promise.resolve(null),
  save: () => Promise.resolve(),
  clear: () => Promise.resolve(),
};
