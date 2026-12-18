import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// 채팅방 가운데 'AI가 … 기록하고 있어요' 알림 (시안: 채팅방 · 일본 여행 방)
type AiRecordingPillProps = { text: string };

function AiRecordingPill({ text }: AiRecordingPillProps) {
  return (
    <View style={styles.row}>
      <View style={styles.pill}>
        <View style={styles.dot} />
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.brand.primaryTint,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: theme.color.brand.primary },
  text: { ...theme.typography.small12, color: theme.color.brand.primary },
});

export default AiRecordingPill;
