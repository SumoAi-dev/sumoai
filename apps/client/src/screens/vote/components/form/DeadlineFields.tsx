import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import CalendarIcon from '@/components/ui/icons/CalendarIcon';
import ClockIcon from '@/components/ui/icons/ClockIcon';
import { theme } from '@/styles/theme';

export type DeadlinePicker = 'date' | 'time';

interface DeadlineFieldsProps {
  dateLabel: string;
  timeLabel: string;
  // 지금 펼쳐진 쪽. 펼친 칸은 파란 테두리 + 연파랑 바탕 + ▴
  openPicker?: DeadlinePicker | null;
  // 넘기지 않으면 누를 수 없는 칸이 된다 (수정 화면).
  onDatePress?: () => void;
  onTimePress?: () => void;
  // 수정 화면에서 마감을 연장했을 때 두 칸 테두리를 파랗게 한다.
  isHighlighted?: boolean;
}

// 마감 시간 날짜 · 시간 두 칸
function DeadlineFields({
  dateLabel,
  timeLabel,
  openPicker = null,
  onDatePress,
  onTimePress,
  isHighlighted = false,
}: DeadlineFieldsProps) {
  const isDateOpen = openPicker === 'date';
  const isTimeOpen = openPicker === 'time';

  return (
    <View style={styles.row}>
      <DeadlineField
        label={dateLabel}
        isOpen={isDateOpen}
        isHighlighted={isHighlighted}
        onPress={onDatePress}
        accessibilityLabel={`마감 날짜 ${dateLabel}`}
        style={styles.dateField}
        renderIcon={(color) => <CalendarIcon color={color} />}
      />
      <DeadlineField
        label={timeLabel}
        isOpen={isTimeOpen}
        isHighlighted={isHighlighted}
        onPress={onTimePress}
        accessibilityLabel={`마감 시간 ${timeLabel}`}
        style={styles.timeField}
        renderIcon={(color) => <ClockIcon color={color} />}
      />
    </View>
  );
}

interface DeadlineFieldProps {
  label: string;
  isOpen: boolean;
  isHighlighted: boolean;
  onPress?: () => void;
  accessibilityLabel: string;
  style: StyleProp<ViewStyle>;
  renderIcon: (color: string) => ReactNode;
}

function DeadlineField({
  label,
  isOpen,
  isHighlighted,
  onPress,
  accessibilityLabel,
  style,
  renderIcon,
}: DeadlineFieldProps) {
  const iconColor = isOpen ? theme.color.brand.primary : theme.color.text.tertiary;
  const isPressable = onPress !== undefined;

  return (
    <Pressable
      accessibilityRole={isPressable ? 'button' : 'text'}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={isPressable ? { expanded: isOpen } : undefined}
      disabled={!isPressable}
      onPress={onPress}
      style={[
        styles.field,
        style,
        isHighlighted && styles.fieldHighlighted,
        isOpen && styles.fieldOpen,
      ]}
    >
      {renderIcon(iconColor)}
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {isPressable ? (
        <Text style={[styles.caret, isOpen && styles.caretOpen]}>{isOpen ? '▴' : '▾'}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: theme.space.sm,
  },
  dateField: {
    flex: 1.2,
  },
  timeField: {
    flex: 1,
  },
  field: {
    minWidth: 0,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.bg.surface,
  },
  fieldHighlighted: {
    borderColor: theme.color.brand.primary,
  },
  fieldOpen: {
    borderWidth: 1.5,
    borderColor: theme.color.brand.primary,
    backgroundColor: theme.color.brand.primarySoft,
  },
  label: {
    ...theme.typography.body15,
    flexShrink: 1,
    color: theme.color.text.primary,
  },
  caret: {
    ...theme.typography.small12,
    marginLeft: 'auto',
    color: theme.color.text.placeholder,
  },
  caretOpen: {
    color: theme.color.brand.primary,
  },
});

export default DeadlineFields;
