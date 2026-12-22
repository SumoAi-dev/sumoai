import { StyleSheet, Text, View } from 'react-native';
import ToggleSwitch from '@/components/ui/ToggleSwitch';
import { theme } from '@/styles/theme';

interface NotificationSettingRowProps {
  title: string;
  description: string | null;
  isEnabled: boolean;
  onToggle: (nextIsEnabled: boolean) => void;
  // 마지막 항목은 아래 구분선이 없다.
  hasDivider: boolean;
}

function NotificationSettingRow({
  title,
  description,
  isEnabled,
  onToggle,
  hasDivider,
}: NotificationSettingRowProps) {
  return (
    <View style={[styles.row, hasDivider && styles.divider]}>
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <ToggleSwitch isOn={isEnabled} onToggle={onToggle} accessibilityLabel={`${title} 알림`} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    minHeight: 48,
    paddingVertical: 6,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: theme.color.border.divider,
  },
  texts: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    ...theme.typography.body15,
    color: theme.color.text.primary,
  },
  description: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
    marginTop: 2,
  },
});

export default NotificationSettingRow;
