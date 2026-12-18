import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@/styles/theme';

// AI 정리 실패 화면. 채팅 화면으로 돌아간다.
type AiSummaryErrorProps = {
  onRetry: () => void;
  onBack: () => void;
};

function AiSummaryError({ onRetry, onBack }: AiSummaryErrorProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, theme.space.lg) }]}>
      <Pressable onPress={onBack} accessibilityRole="button" style={styles.backButton}>
        <Text style={styles.backLabel}>뒤로</Text>
      </Pressable>
      <View style={styles.body}>
        <Text style={styles.title}>정리하지 못했어요</Text>
        <Text style={styles.caption}>잠시 후 다시 시도해 주세요.</Text>
      </View>
      <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retryButton}>
        <Text style={styles.retryText}>다시 시도</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.color.bg.surface, paddingHorizontal: theme.space.xl },
  backButton: { alignSelf: 'flex-start', paddingVertical: theme.space.md },
  backLabel: { ...theme.typography.body14, color: theme.color.text.secondary },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.space.sm },
  title: { ...theme.typography.title22, color: theme.color.text.primary },
  caption: { ...theme.typography.body14, color: theme.color.text.tertiary },
  retryButton: { height: 52, borderRadius: theme.radius.md, backgroundColor: theme.color.brand.primary, alignItems: 'center', justifyContent: 'center' },
  retryText: { ...theme.typography.body16Medium, color: theme.color.text.onDark },
});

export default AiSummaryError;
