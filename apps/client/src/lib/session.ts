import { postRefreshToken, setAccessTokenRefresher } from '@/lib/api';
import { refreshTokenStorage } from '@/lib/refreshTokenStorage';
import { TokenStore } from '@/lib/tokenStore';

// 앱에 하나만 둔다. HTTP 요청이 401 을 받으면 여기서 새 토큰을 받아 다시 보낸다.
export const tokenStore = new TokenStore(postRefreshToken, refreshTokenStorage);
setAccessTokenRefresher((staleToken) => tokenStore.refresh(staleToken));
