import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '@/styles/theme';

// 잠깐 떴다 사라지는 검은 알림 (시안: 메시지가 복사되었어요 · 문장을 바꿨어요).
// 언제 숨길지는 부모가 정한다. 위치는 style 로 받는다 (예: { bottom: 10 }).
interface ToastProps {
  message: string;
  icon?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

function Toast({ message, icon, style }: ToastProps) {
  return (
    <View style={[styles.wrap, style]} pointerEvents="none">
      <View style={styles.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
        {icon}
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: theme.space.lg,
  },
  // rgba(17,17,19,.88): 시안의 #111113e0
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingVertical: 10,
    paddingHorizontal: theme.space.lg,
    borderRadius: theme.radius.full,
    backgroundColor: 'rgba(17,17,19,.88)',
    boxShadow: '0 8px 24px rgba(0,0,0,.18)',
  },
  text: { ...theme.typography.body14, lineHeight: undefined, color: theme.color.text.onDark },
});

export default Toast;
