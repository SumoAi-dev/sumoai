import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { theme } from '@/styles/theme';

interface VoteMessageScreenProps {
  title: string;
  // null 이면 불러오는 중 표시
  message: string | null;
  onBackPress: () => void;
  // 넘기면 「다시 시도」가 생긴다
  onRetry?: () => void;
}

// 투표를 보여 줄 수 없을 때의 화면: 불러오는 중 · 불러오기 실패 · 수정할 수 없음
// [제안] 시안 없음
function VoteMessageScreen({ title, message, onBackPress, onRetry }: VoteMessageScreenProps) {
  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader title={title} onBackPress={onBackPress} />
      <View style={styles.body}>
        {message === null ? (
          <ActivityIndicator color={theme.color.brand.primary} accessibilityLabel="불러오는 중" />
        ) : (
          <Text style={styles.message}>{message}</Text>
        )}
        {message !== null && onRetry ? (
          <Button label="다시 시도" variant="outline" onPress={onRetry} />
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.lg,
    paddingHorizontal: theme.space.xl,
  },
  message: {
    ...theme.typography.body15,
    color: theme.color.text.secondary,
    textAlign: 'center',
  },
});

export default VoteMessageScreen;
