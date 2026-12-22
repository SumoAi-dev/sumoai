import { StyleSheet, Text, View } from 'react-native';
import Badge from '@/components/ui/Badge';
import { theme } from '@/styles/theme';

interface VoteHeaderInfoProps {
  isAiGenerated: boolean;
  sourceLabel: string;
  topic: string;
  deadlineLabel: string;
  isDeadlineSoon: boolean;
  participationLabel: string;
  selectionLabel: string;
}

// "AI 생성" 배지 줄 + 투표 주제 + 메타 줄(마감 · 참여 · 선택 방식)
function VoteHeaderInfo({
  isAiGenerated,
  sourceLabel,
  topic,
  deadlineLabel,
  isDeadlineSoon,
  participationLabel,
  selectionLabel,
}: VoteHeaderInfoProps) {
  return (
    <View style={styles.container}>
      <View style={styles.sourceRow}>
        {isAiGenerated ? <Badge label="AI 생성" /> : null}
        <Text style={styles.sourceLabel}>{sourceLabel}</Text>
      </View>
      <Text style={styles.topic}>{topic}</Text>
      <View style={styles.metaRow}>
        <Text style={[styles.meta, isDeadlineSoon && styles.metaUrgent]}>{deadlineLabel}</Text>
        <Text style={styles.meta}>{participationLabel}</Text>
        <Text style={styles.meta}>{selectionLabel}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    marginBottom: theme.space.sm,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
  },
  sourceLabel: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
  },
  topic: {
    ...theme.typography.title22,
    color: theme.color.text.primary,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space.md,
  },
  meta: {
    ...theme.typography.caption13,
    color: theme.color.text.tertiary,
  },
  metaUrgent: {
    color: theme.color.status.error,
  },
});

export default VoteHeaderInfo;
