import { Pressable, StyleSheet, Text, View } from 'react-native';
import Icon from '@/components/ai/Icon';
import type { DecidedItem } from '@/components/ai/AiSummaryTab';
import { theme } from '@/styles/theme';

// 다 정해졌을 때 AI 답 아래 붙는 확정 카드 (시안: AI · 모두 정함 · 확정해서 공유)
type AiAllSetCardProps = {
  items: DecidedItem[];
  onChange: (key: string) => void;
  onConfirm: () => void;
};

function AiAllSetCard({ items, onChange, onConfirm }: AiAllSetCardProps) {
  return (
    <View style={styles.card}>
      {items.map((item) => (
        <View key={item.key} style={styles.row}>
          <Text style={styles.label}>{item.label}</Text>
          <Text style={styles.value}>{item.value}</Text>
          <Pressable
            onPress={() => onChange(item.key)}
            accessibilityRole="button"
            accessibilityLabel={`${item.label} 바꾸기`}
            hitSlop={8}
          >
            <Text style={styles.change}>바꾸기</Text>
          </Pressable>
        </View>
      ))}
      <Pressable onPress={onConfirm} accessibilityRole="button" style={styles.confirmButton}>
        <Icon name="check" size={15} color={theme.color.text.onDark} strokeWidth={2.4} />
        <Text style={styles.confirmText}>확정해서 공유</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: theme.space.sm,
    paddingTop: theme.space.xs,
    paddingHorizontal: theme.space.md,
    paddingBottom: 10,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.bg.surface,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.brand.primaryLine,
  },
  label: { ...theme.typography.caption13, width: 56, color: theme.color.text.tertiary },
  value: { ...theme.typography.caption13, flex: 1, minWidth: 0, color: theme.color.text.primary },
  change: { ...theme.typography.small12, color: theme.color.brand.primary },
  confirmButton: {
    marginTop: 10,
    height: 42,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 10,
    backgroundColor: theme.color.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { ...theme.typography.body14Medium, color: theme.color.text.onDark },
});

export default AiAllSetCard;
