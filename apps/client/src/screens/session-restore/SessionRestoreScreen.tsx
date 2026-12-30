import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Button from '@/components/ui/Button';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { theme } from '@/styles/theme';

interface SessionRestoreScreenProps {
  hasFailed: boolean;
  onRetry: () => void;
}

// 앱을 켤 때 저장된 로그인을 확인하는 동안 · 서버에 닿지 못했을 때의 화면
// [제안] 시안 없음
function SessionRestoreScreen({ hasFailed, onRetry }: SessionRestoreScreenProps) {
  return (
    <View style={styles.screen}>
      {hasFailed ? (
        <>
          <Text style={styles.message} accessibilityLiveRegion="polite">
            {ERROR_MESSAGES.sessionRestoreFailed}
          </Text>
          <Button label="다시 시도" variant="outline" onPress={onRetry} />
        </>
      ) : (
        <ActivityIndicator
          color={theme.color.brand.primary}
          accessibilityLabel="로그인 확인하는 중"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.lg,
    paddingHorizontal: theme.space.xl,
    backgroundColor: theme.color.bg.surface,
  },
  message: {
    ...theme.typography.body15,
    color: theme.color.text.secondary,
    textAlign: 'center',
  },
});

export default SessionRestoreScreen;
