import { StyleSheet, Text, TextInput, View } from 'react-native';
import { FONT_FAMILY, theme } from '@/styles/theme';

interface ProfileTextFieldProps {
  label: string;
  value: string;
  hint: string;
  // 넘기지 않으면 고칠 수 없는 회색 칸이 된다 (예: 이메일).
  onChangeText?: (text: string) => void;
}

// 라벨 + 입력칸 + 안내 글
function ProfileTextField({ label, value, hint, onChangeText }: ProfileTextFieldProps) {
  const isEditable = onChangeText !== undefined;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        editable={isEditable}
        accessibilityLabel={label}
        style={[styles.input, !isEditable && styles.inputReadOnly]}
      />
      <Text style={styles.hint}>{hint}</Text>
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
  hint: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
});

export default ProfileTextField;
