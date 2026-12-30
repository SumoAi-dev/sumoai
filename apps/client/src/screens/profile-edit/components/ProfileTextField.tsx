import { StyleSheet, Text, TextInput, View } from 'react-native';
import { FONT_FAMILY, theme } from '@/styles/theme';

interface ProfileTextFieldProps {
  label: string;
  value: string;
  hint: string;
  // 넘기지 않으면 고칠 수 없는 회색 칸이 된다 (예: 이메일).
  onChangeText?: (text: string) => void;
  // 있으면 칸 테두리를 빨갛게 하고, 안내 글 대신 이 문구를 빨간 글씨로 보여 준다 (시안: 오류 · 닉네임 규칙)
  errorMessage?: string | null;
  // 있으면 오른쪽 아래에 「지금 글자 수 / 최대」를 보여 준다. 넘으면 빨갛게.
  maxLength?: number;
}

// 라벨 + 입력칸 + 안내 글(또는 빨간 오류 글)
function ProfileTextField({
  label,
  value,
  hint,
  onChangeText,
  errorMessage = null,
  maxLength,
}: ProfileTextFieldProps) {
  const isEditable = onChangeText !== undefined;
  const hasError = errorMessage !== null;
  const length = value.trim().length;
  const isOverLimit = maxLength !== undefined && length > maxLength;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        editable={isEditable}
        accessibilityLabel={label}
        accessibilityHint={errorMessage ?? undefined}
        style={[styles.input, !isEditable && styles.inputReadOnly, hasError && styles.inputError]}
      />
      <View style={styles.bottomRow}>
        <Text
          style={[styles.hint, hasError && styles.errorText]}
          accessibilityLiveRegion={hasError ? 'polite' : 'none'}
        >
          {errorMessage ?? hint}
        </Text>
        {maxLength === undefined ? null : (
          <Text style={[styles.counter, isOverLimit && styles.errorText]}>
            {length} / {maxLength}
          </Text>
        )}
      </View>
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
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.bg.surface,
    // TextInput 에 lineHeight 를 주면 iOS 에서 글자가 위로 쏠려서 크기와 폰트만 준다.
    fontFamily: FONT_FAMILY.regular,
    fontSize: theme.typography.body15.fontSize,
    color: theme.color.text.primary,
  },
  inputReadOnly: {
    backgroundColor: theme.color.bg.neutral,
    color: theme.color.text.tertiary,
  },
  inputError: {
    borderColor: theme.color.status.error,
  },
  bottomRow: {
    flexDirection: 'row',
    gap: theme.space.sm,
  },
  hint: {
    ...theme.typography.small12,
    flex: 1,
    color: theme.color.text.placeholder,
  },
  counter: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
  errorText: {
    color: theme.color.status.error,
  },
});

export default ProfileTextField;
