import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// primary: 파란 바탕 흰 글자 ("AI 생성", "내 선택")
// inverse: 흰 바탕 파란 굵은 글자 (종료 화면 파란 카드 안 "1위")
// translucent: 반투명 흰 바탕 흰 글자 (종료 화면 파란 카드 안 "내 선택")
type BadgeTone = 'primary' | 'inverse' | 'translucent';

// md: 안쪽 2 × 7 ("AI 생성") · sm: 안쪽 1 × 6 ("내 선택", "1위")
type BadgeSize = 'md' | 'sm';

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  size?: BadgeSize;
}

function Badge({ label, tone = 'primary', size = 'md' }: BadgeProps) {
  return (
    <View style={[styles.base, sizeStyles[size], toneStyles[tone].container]}>
      <Text style={toneStyles[tone].label}>{label}</Text>
    </View>
  );
}

// 시안 토큰 밖 값: 파란 카드 위의 반투명 흰색
const TRANSLUCENT_WHITE = 'rgba(255, 255, 255, 0.22)';

const styles = StyleSheet.create({
  base: {
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
});

const sizeStyles = StyleSheet.create({
  md: { paddingVertical: 2, paddingHorizontal: 7 },
  sm: { paddingVertical: 1, paddingHorizontal: 6 },
});

const toneStyles = {
  primary: StyleSheet.create({
    container: { backgroundColor: theme.color.brand.primary },
    label: { ...theme.typography.tiny11, color: theme.color.text.onDark },
  }),
  inverse: StyleSheet.create({
    container: { backgroundColor: theme.color.bg.surface },
    label: { ...theme.typography.tiny11SemiBold, color: theme.color.brand.primary },
  }),
  translucent: StyleSheet.create({
    container: { backgroundColor: TRANSLUCENT_WHITE },
    label: { ...theme.typography.tiny11, color: theme.color.text.onDark },
  }),
} satisfies Record<BadgeTone, unknown>;

export default Badge;
