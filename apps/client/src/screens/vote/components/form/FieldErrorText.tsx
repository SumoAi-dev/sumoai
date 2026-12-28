import { StyleSheet, Text } from 'react-native';
import { theme } from '@/styles/theme';

interface FieldErrorTextProps {
  // null 이면 아무것도 그리지 않는다
  message: string | null;
}

// 입력칸 아래 빨간 글씨 (오류 지시서 1-2)
function FieldErrorText({ message }: FieldErrorTextProps) {
  return message === null ? null : (
    <Text style={styles.text} accessibilityRole="alert">
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    ...theme.typography.caption13,
    color: theme.color.status.error,
  },
});

export default FieldErrorText;
