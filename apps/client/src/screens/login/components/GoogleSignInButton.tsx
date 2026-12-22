import { Pressable, StyleSheet, Text } from 'react-native';
import GoogleLogo from '@/components/ui/icons/GoogleLogo';
import { theme } from '@/styles/theme';

interface GoogleSignInButtonProps {
  onPress: () => void;
}

// 흰 바탕 + 테두리 + 가운데 구글 로고와 글자
function GoogleSignInButton({ onPress }: GoogleSignInButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <GoogleLogo size={18} />
      <Text style={styles.label}>Google로 계속하기</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.sm,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.bg.surface,
  },
  pressed: {
    opacity: 0.85,
  },
  label: {
    ...theme.typography.body15,
    color: theme.color.text.primary,
  },
});

export default GoogleSignInButton;
