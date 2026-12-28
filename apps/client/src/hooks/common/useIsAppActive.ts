import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
}

// 앱이 화면에 떠 있는지. 다른 앱으로 갔거나(폰) 다른 탭을 보고 있으면(웹) false
export function useIsAppActive(): boolean {
  return useSyncExternalStore(subscribe, () => AppState.currentState === 'active');
}
