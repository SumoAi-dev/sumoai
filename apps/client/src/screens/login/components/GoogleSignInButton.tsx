import { Pressable, StyleSheet, Text } from 'react-native';
import GoogleLogo from '@/components/ui/icons/GoogleLogo';
import { theme } from '@/styles/theme';

interface GoogleSignInButtonProps {
  onPress: () => void;
  // 웹 버튼(GoogleSignInButton.web.tsx)과 props 를 맞춘다. 폰 구글 로그인은 개발 빌드 작업 때 붙인다.
  onIdToken: (idToken: string) => void;
  // 웹 버튼과 props 를 맞춘다. 폰은 onPress 로 시작을 알 수 있어서 쓰지 않는다.
  onSignInStart?: () => void;
}

// 흰 바탕 + 테두리 + 가운데 구글 로고와 글자 (폰용. 웹은 GoogleSignInButton.web.tsx)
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
