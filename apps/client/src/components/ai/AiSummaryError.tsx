import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@/components/ai/Icon';
import { theme } from '@/styles/theme';

// AI 정리에 실패했을 때 전체 화면 (시안: 오류 · AI 정리 실패)
type AiSummaryErrorProps = {
  onRetry: () => void;
  onBack: () => void;
};

function AiSummaryError({ onRetry, onBack }: AiSummaryErrorProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="뒤로"
          style={styles.backButton}
        >
          <Icon name="chevronLeft" size={20} />
        </Pressable>
        <Text style={styles.headerTitle}>AI 정리</Text>
      </View>

      <View style={styles.body}>
        <View style={styles.badge}>
          <Text style={styles.badgeMark}>!</Text>
        </View>
        <Text style={styles.title} accessibilityRole="header">
          정리하지 못했어요
        </Text>
        <Text style={styles.message}>
          AI가 잠시 응답하지 않아요.{'\n'}잠시 후 다시 시도해 주세요.
        </Text>
        <Text style={styles.tip}>
          대화가 너무 적으면(메시지 5개 미만) 정리할 내용이 부족할 수 있어요. 대화를 조금 더 나눈 뒤
          다시 시도해 보세요.
        </Text>
      </View>

      <View
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.lg) + 14 }]}
      >
        <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retryButton}>
          <Text style={styles.retryText}>다시 시도</Text>
        </Pressable>
        <Pressable onPress={onBack} accessibilityRole="link" hitSlop={8}>
          <Text style={styles.backText}>채팅방으로 돌아가기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
    paddingTop: 6,
    paddingHorizontal: theme.space.md,
    paddingBottom: theme.space.xs,
  },
  backButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerTitle: {
    ...theme.typography.title17,
    marginLeft: theme.space.xs,
    color: theme.color.text.primary,
  },
  body: { flex: 1, alignItems: 'center', paddingTop: 56, paddingHorizontal: theme.space.xl },
  // #FBEFEB: 시안의 오류 배지 배경 (theme 에 없음)
  badge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FBEFEB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeMark: {
    ...theme.typography.title20,
    width: 30,
    height: 30,
    lineHeight: 26,
    textAlign: 'center',
    borderRadius: 15,
    borderWidth: 1.8,
    borderColor: theme.color.status.error,
    color: theme.color.status.error,
  },
  title: { ...theme.typography.title22, marginTop: 20, color: theme.color.text.primary },
  message: {
    ...theme.typography.body14,
    marginTop: 10,
    textAlign: 'center',
    color: theme.color.text.tertiary,
  },
  tip: {
    ...theme.typography.caption13,
    marginTop: theme.space.xl,
    alignSelf: 'stretch',
    paddingVertical: theme.space.md,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: theme.color.bg.subtle,
    color: theme.color.text.tertiary,
  },
  footer: { paddingHorizontal: theme.space.xl, gap: theme.space.md },
  retryButton: {
    height: 52,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: { ...theme.typography.body16Medium, color: theme.color.text.onDark },
  backText: {
    ...theme.typography.caption13,
    alignSelf: 'center',
    color: theme.color.text.tertiary,
    textDecorationLine: 'underline',
  },
});

export default AiSummaryError;
