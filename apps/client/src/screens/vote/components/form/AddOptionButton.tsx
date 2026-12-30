import { Pressable, StyleSheet, Text } from 'react-native';
import { theme } from '@/styles/theme';

interface AddOptionButtonProps {
  // 최대 개수에 닿으면 버튼 대신 안내 문구를 보여 준다.
  isMaxReached: boolean;
  maxOptionCount: number;
  onPress: () => void;
}

// 점선 "+ 선택지 추가하기" 버튼
function AddOptionButton({ isMaxReached, maxOptionCount, onPress }: AddOptionButtonProps) {
  if (isMaxReached) {
    return (
      <Text style={styles.maxNotice}>선택지는 최대 {maxOptionCount}개까지 만들 수 있어요</Text>
    );
  }

  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.button}>
      <Text style={styles.plus}>+</Text>
      <Text style={styles.label}>선택지 추가하기</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 46,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.color.border.default,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.bg.surface,
  },
  plus: {
    fontFamily: theme.typography.body15.fontFamily,
    fontSize: 18,
    lineHeight: 18,
    color: theme.color.text.secondary,
  },
  label: {
    ...theme.typography.body15,
    color: theme.color.text.secondary,
  },
  maxNotice: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
    textAlign: 'center',
    paddingVertical: theme.space.xs,
  },
});

export default AddOptionButton;
