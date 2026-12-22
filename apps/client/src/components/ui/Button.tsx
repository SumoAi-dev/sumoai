import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '@/styles/theme';

// primary: 파란 버튼 (투표하기) · dark: 검은 버튼 (채팅방으로) · outline: 테두리 버튼 (선택 바꾸기)
// muted: 회색 버튼 (탈퇴 취소) · danger: 빨간 버튼 (탈퇴하기)
type ButtonVariant = 'primary' | 'dark' | 'outline' | 'muted' | 'danger';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  // 너비처럼 바깥 배치에 필요한 값만 넘긴다. 예) { width: 120 }, { flex: 1 }
  style?: StyleProp<ViewStyle>;
  // true 면 variant 와 상관없이 회색으로 바뀌고 눌리지 않는다. 예) 바뀐 게 없는 "수정 완료"
  isDisabled?: boolean;
}

function Button({ label, onPress, variant = 'primary', style, isDisabled = false }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        isDisabled ? styles.disabled : variantStyles[variant].container,
        pressed && !isDisabled && styles.pressed,
        style,
      ]}
    >
      <Text style={isDisabled ? styles.disabledLabel : variantStyles[variant].label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: 52,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.space.lg,
  },
  pressed: {
    opacity: 0.85,
  },
  disabled: {
    backgroundColor: theme.color.bg.muted,
  },
  disabledLabel: {
    ...theme.typography.body16Medium,
    color: theme.color.text.placeholder,
  },
});

const variantStyles = {
  primary: StyleSheet.create({
    container: { backgroundColor: theme.color.brand.primary },
    label: { ...theme.typography.body16Medium, color: theme.color.text.onDark },
  }),
  dark: StyleSheet.create({
    container: { backgroundColor: theme.color.text.primary },
    label: { ...theme.typography.body16Medium, color: theme.color.text.onDark },
  }),
  outline: StyleSheet.create({
    container: {
      borderWidth: 1,
      borderColor: theme.color.border.default,
      backgroundColor: theme.color.bg.surface,
    },
    label: { ...theme.typography.body15, color: theme.color.text.primary },
  }),
  muted: StyleSheet.create({
    container: { backgroundColor: theme.color.bg.muted },
    label: { ...theme.typography.body15, color: theme.color.text.primary },
  }),
  danger: StyleSheet.create({
    container: { backgroundColor: theme.color.status.error },
    label: { ...theme.typography.body16Medium, color: theme.color.text.onDark },
  }),
} satisfies Record<ButtonVariant, unknown>;

export default Button;
