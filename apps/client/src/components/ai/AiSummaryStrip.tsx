import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Summary } from '@/components/ai/AiSummaryTab';
import { theme } from '@/styles/theme';

// AI 탭 맨 위의 짧은 요약. 누르면 요약 탭으로 간다. (시안: AI 진행 · AI 의 'AI 대화 요약' 띠)
type AiSummaryStripProps = {
  summary: Summary;
  onPress: () => void;
};

function AiSummaryStrip({ summary, onPress }: AiSummaryStripProps) {
  const rows = [
    { label: '정해짐', value: summary.decided.map((item) => item.value).join(' · ') },
    { label: '논의 중', value: summary.open.map((item) => item.label).join(' · ') },
  ].filter((row) => row.value !== '');

  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.strip}>
      <View style={styles.header}>
        <Text style={styles.title}>
          AI 대화 요약 · 메시지 {summary.messageCount}개 · {summary.memberCount}명
        </Text>
        <Text style={styles.more}>자세히 ›</Text>
      </View>
      {rows.map((row, index) => (
        <View key={row.label} style={[styles.row, index < rows.length - 1 && styles.rowDivider]}>
          <Text style={styles.label}>{row.label}</Text>
          <Text style={styles.value}>{row.value}</Text>
        </View>
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {
    paddingVertical: theme.space.sm,
    paddingHorizontal: theme.space.md,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    backgroundColor: theme.color.brand.primarySoft,
    borderRadius: theme.radius.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 2,
  },
  title: { ...theme.typography.small12Medium, color: theme.color.brand.primary },
  more: { ...theme.typography.small12, color: theme.color.brand.primary },
  row: { flexDirection: 'row', gap: 10, paddingVertical: 5 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: theme.color.border.divider },
  label: { ...theme.typography.caption13, width: 48, color: theme.color.text.tertiary },
  value: { ...theme.typography.caption13, flex: 1, minWidth: 0, color: theme.color.text.primary },
});

export default AiSummaryStrip;
