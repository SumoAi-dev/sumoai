import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from '@/components/ui/Toast';

// 토스트가 보이는 시간 (지시서: 2.5초 뒤 사라짐)
const TOAST_DURATION_MS = 2500;
// 화면 아래 버튼(높이 52 + 여백) 바로 위에 뜨게 띄우는 거리
const TOAST_BOTTOM_OFFSET = 96;

interface ToastContextValue {
  // 잠깐 떴다 사라지는 알림. 한 번에 하나만 보이고, 새로 띄우면 이전 것은 바로 바뀐다.
  showToast: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

interface ToastProviderProps {
  children: ReactNode;
}

// 어느 화면에서나 useToast().showToast('…') 한 줄로 기존 Toast 를 띄운다.
function ToastProvider({ children }: ToastProviderProps) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(hideTimer.current), []);

  const showToast = (nextMessage: string) => {
    clearTimeout(hideTimer.current);
    setMessage(nextMessage);
    hideTimer.current = setTimeout(() => setMessage(null), TOAST_DURATION_MS);
  };

  return (
    <ToastContext value={{ showToast }}>
      <View style={styles.container}>
        {children}
        {message ? (
          <Toast message={message} style={{ bottom: insets.bottom + TOAST_BOTTOM_OFFSET }} />
        ) : null}
      </View>
    </ToastContext>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (value === null) {
    throw new Error('useToast 는 ToastProvider 안에서만 쓸 수 있다.');
  }
  return value;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});

export default ToastProvider;
