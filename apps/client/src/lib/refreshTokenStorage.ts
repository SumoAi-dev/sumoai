import * as SecureStore from 'expo-secure-store';
import type { RefreshTokenStorage } from '@/lib/tokenStore';

const KEY = 'refreshToken';

// 폰: 운영체제가 암호화해 주는 저장소(iOS 키체인 · Android 키스토어)에 리프레시 토큰을 둔다.
// 리프레시 토큰은 한 기기만 써야 한다. 백업으로 다른 폰에 복사되면 두 폰이 같은 토큰을 써서
// 서버가 도난으로 보고 모든 기기를 로그아웃시키므로, 이 기기에만 남긴다.
export const refreshTokenStorage: RefreshTokenStorage = {
  load: () => SecureStore.getItemAsync(KEY),
  save: (refreshToken) =>
    SecureStore.setItemAsync(KEY, refreshToken, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  clear: () => SecureStore.deleteItemAsync(KEY),
};
