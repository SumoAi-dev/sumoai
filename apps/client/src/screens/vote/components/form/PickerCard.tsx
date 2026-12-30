import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// 시안 토큰 밖 값: 달력 · 시간 휠 카드 그림자
const CARD_SHADOW = '0 6px 20px rgba(17, 17, 19, 0.06)';

interface PickerCardProps {
  title: string;
  onDonePress: () => void;
  children: ReactNode;
}

// 달력 · 시간 휠이 들어가는 카드 틀 (제목 + 파란 "완료")
function PickerCard({ title, onDonePress, children }: PickerCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <Pressable accessibilityRole="button" onPress={onDonePress} hitSlop={8}>
          <Text style={styles.done}>완료</Text>
        </Pressable>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingTop: theme.space.md,
    paddingHorizontal: 14,
    paddingBottom: 14,
    borderWidth: 1,
    borderColor: theme.color.border.subtle,
    borderRadius: 14,
    backgroundColor: theme.color.bg.surface,
    boxShadow: CARD_SHADOW,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...theme.typography.body14SemiBold,
    color: theme.color.text.primary,
  },
  done: {
    ...theme.typography.body14Medium,
    color: theme.color.brand.primary,
  },
});

export default PickerCard;
