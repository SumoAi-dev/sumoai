import { Pressable, StyleSheet, Text, View } from 'react-native';
import AiSummaryLines from '@/components/ai/AiSummaryLines';
import CheckIcon from '@/components/ui/icons/CheckIcon';
import { theme } from '@/styles/theme';

// 다 정해졌을 때 AI 말 아래 붙는 세 줄 확정 카드 (시안: AI · 모두 정함 · 확정해서 공유)
type AiAllSetCardProps = {
  lines: string[];
  onChangeLine: (index: number, text: string) => void;
  onConfirm: () => void;
};

function AiAllSetCard({ lines, onChangeLine, onConfirm }: AiAllSetCardProps) {
  return (
    <View style={styles.card}>
      <AiSummaryLines lines={lines} onChangeLine={onChangeLine} />
      <Pressable onPress={onConfirm} accessibilityRole="button" style={styles.confirmButton}>
        <CheckIcon size={16} color={theme.color.text.onDark} strokeWidth={2.6} />
        <Text style={styles.confirmText}>확정해서 공유</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingTop: theme.space.xs,
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.brand.primarySoft,
  },
  confirmButton: {
    marginTop: theme.space.sm,
    height: 44,
    flexDirection: 'row',
    gap: 6,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { ...theme.typography.body14Medium, color: theme.color.text.onDark },
});

export default AiAllSetCard;
