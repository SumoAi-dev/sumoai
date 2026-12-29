import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { FONT_FAMILY, theme } from '@/styles/theme';

interface AuthTextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  // 있으면 테두리를 빨갛게 하고 칸 아래에 보여 준다
  errorMessage?: string | null;
}

// 로그인 · 회원가입에서 같이 쓰는 라벨 + 입력칸
function AuthTextField({ label, errorMessage = null, ...inputProps }: AuthTextFieldProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={theme.color.text.placeholder}
        {...inputProps}
        accessibilityLabel={label}
        accessibilityHint={errorMessage ?? undefined}
        style={[styles.input, errorMessage !== null && styles.inputError]}
      />
      {errorMessage !== null && (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {errorMessage}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: theme.space.sm,
  },
  label: {
    ...theme.typography.caption13Medium,
    color: theme.color.text.primary,
  },
  input: {
    height: 52,
    paddingVertical: 0,
    paddingHorizontal: theme.space.lg,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.bg.surface,
    // TextInput 에 lineHeight 를 주면 iOS 에서 글자가 위로 쏠려서 크기와 폰트만 준다.
    fontFamily: FONT_FAMILY.regular,
    fontSize: theme.typography.body15.fontSize,
    color: theme.color.text.primary,
  },
  inputError: {
    borderColor: theme.color.status.error,
  },
  error: {
    ...theme.typography.small12,
    color: theme.color.status.error,
  },
});

export default AuthTextField;
