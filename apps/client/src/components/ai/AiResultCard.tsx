import { Pressable, StyleSheet, Text, View } from 'react-native';
import Avatar from '@/components/ai/Avatar';
import { theme } from '@/styles/theme';

// 채팅방에 올라오는 AI 정리 완료 메시지 (시안: AI 제안 모두 보기 화면의 'AI · 14:06' 카드)
type AiResultCardProps = {
  time: string;
  text: string;
  actionLabel: string;
  onPressAction: () => void;
};

function AiResultCard({ time, text, actionLabel, onPressAction }: AiResultCardProps) {
  return (
    <View style={styles.row}>
      <Avatar label="AI" tone="ai" />
      <View style={styles.card}>
        <Text style={styles.meta}>AI · {time}</Text>
        <Text style={styles.text}>{text}</Text>
        <Pressable onPress={onPressAction} accessibilityRole="button" style={styles.button}>
          <Text style={styles.buttonText}>{actionLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  card: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    backgroundColor: theme.color.brand.primarySoft,
    borderRadius: theme.radius.md,
    padding: 14,
  },
  meta: { ...theme.typography.small12Medium, color: theme.color.brand.primary },
  text: { ...theme.typography.body15, color: theme.color.text.primary },
  button: {
    marginTop: theme.space.md,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.brand.primary,
  },
  buttonText: { ...theme.typography.caption13, color: theme.color.text.onDark },
});

export default AiResultCard;
