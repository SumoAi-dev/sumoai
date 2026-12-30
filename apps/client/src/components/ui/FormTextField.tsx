import type { ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { FONT_FAMILY, theme } from '@/styles/theme';

interface FormTextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  // 칸 아래 회색 안내 글
  hint?: string;
  // 있으면 칸 테두리를 빨갛게 하고, 안내 글 대신 이 문구를 빨간 글씨로 보여 준다
  error?: string | null;
  // 칸 오른쪽 안쪽에 겹쳐 놓는 버튼 (예: 비밀번호 눈 아이콘)
  right?: ReactNode;
}

// 라벨 + 입력칸 + 안내 글(또는 빨간 오류 글). 로그인 · 회원가입에서 쓴다.
function FormTextField({ label, hint, error = null, right, ...inputProps }: FormTextFieldProps) {
  const message = error ?? hint;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          {...inputProps}
          accessibilityLabel={label}
          accessibilityHint={message}
          placeholderTextColor={theme.color.text.placeholder}
          style={[
            styles.input,
            right !== undefined && styles.inputWithRight,
            error !== null && styles.inputError,
          ]}
        />
        {right === undefined ? null : <View style={styles.right}>{right}</View>}
      </View>
      {message ? (
        <Text
          style={[styles.message, error !== null && styles.errorText]}
          accessibilityLiveRegion={error === null ? 'none' : 'polite'}
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  label: {
    ...theme.typography.caption13Medium,
    color: theme.color.text.primary,
  },
  input: {
    height: 48,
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
  // 글자가 오른쪽 버튼 밑으로 들어가지 않게 비워 둔다
  inputWithRight: {
    paddingRight: 48,
  },
  inputError: {
    borderColor: theme.color.status.error,
  },
  right: {
    position: 'absolute',
    top: 4,
    right: 4,
  },
  message: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
  errorText: {
    color: theme.color.status.error,
  },
});

export default FormTextField;
