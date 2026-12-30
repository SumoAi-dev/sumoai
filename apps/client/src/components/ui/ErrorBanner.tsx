import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// 시안 토큰 밖 값: 오류 배너 배경 (지시서 1-2)
const ERROR_BANNER_BACKGROUND = '#FBEFEB';
const RETRY_HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

interface ErrorBannerProps {
  message: string;
  // 넘기면 오른쪽에 「다시 시도」가 생긴다
  onRetry?: () => void;
  retryLabel?: string;
}

// 화면 위쪽에 남아 있는 오류 안내 (시안: 오류 · 프로필 저장 실패, 오류 · 투표 제출 실패)
// 빨간 ! + 문구 + 오른쪽 「다시 시도」
function ErrorBanner({ message, onRetry, retryLabel = '다시 시도' }: ErrorBannerProps) {
  return (
    <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <View style={styles.mark}>
        <Text style={styles.markText}>!</Text>
      </View>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <Pressable accessibilityRole="button" onPress={onRetry} hitSlop={RETRY_HIT_SLOP}>
          <Text style={styles.retry}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingVertical: theme.space.md,
    paddingHorizontal: theme.space.lg,
    borderRadius: theme.radius.md,
    backgroundColor: ERROR_BANNER_BACKGROUND,
  },
  mark: {
    width: 18,
    height: 18,
    borderRadius: theme.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.status.error,
  },
  markText: {
    ...theme.typography.small12,
    lineHeight: undefined,
    color: theme.color.text.onDark,
  },
  message: {
    ...theme.typography.body14,
    flex: 1,
    color: theme.color.text.primary,
  },
  retry: {
    ...theme.typography.body14SemiBold,
    color: theme.color.status.error,
  },
});

export default ErrorBanner;
