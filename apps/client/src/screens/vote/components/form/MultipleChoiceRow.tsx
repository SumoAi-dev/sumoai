import { StyleSheet, Text, View } from 'react-native';
import LockIcon from '@/components/ui/icons/LockIcon';
import ToggleSwitch from '@/components/ui/ToggleSwitch';
import { theme } from '@/styles/theme';

interface MultipleChoiceRowProps {
  isEnabled: boolean;
  // 수정 화면처럼 투표가 시작된 뒤에는 잠겨서 스위치 대신 자물쇠가 나온다.
  isLocked: boolean;
  onToggle?: (nextIsEnabled: boolean) => void;
}

// "투표 방식" 아래 "다중 선택" 줄
function MultipleChoiceRow({ isEnabled, isLocked, onToggle }: MultipleChoiceRowProps) {
  if (isLocked) {
    return (
      <View style={[styles.row, styles.rowLocked]}>
        <Text style={[styles.label, styles.labelLocked]}>
          다중 선택 · {isEnabled ? '켜짐' : '꺼짐'}
        </Text>
        <LockIcon />
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <Text style={styles.label}>다중 선택</Text>
      <ToggleSwitch
        isOn={isEnabled}
        onToggle={(nextIsOn) => onToggle?.(nextIsOn)}
        accessibilityLabel="다중 선택"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    minHeight: 56,
    paddingVertical: theme.space.sm,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: theme.radius.md,
  },
  rowLocked: {
    minHeight: 52,
    borderColor: theme.color.border.subtle,
    backgroundColor: theme.color.bg.neutral,
  },
  label: {
    ...theme.typography.body15,
    flex: 1,
    color: theme.color.text.primary,
  },
  labelLocked: {
    color: theme.color.text.secondary,
  },
});

export default MultipleChoiceRow;
