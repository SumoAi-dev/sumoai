import { EMAIL_CODE_LENGTH } from '@sumo-ai/shared';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import CodeInput from '@/components/ui/CodeInput';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useRemainingSeconds from '@/hooks/common/useRemainingSeconds';
import { formatRemainingTime } from '@/lib/signupDraft';
import { theme } from '@/styles/theme';

const RESEND_HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 };

interface SignupCodeScreenProps {
  email: string;
  code: string;
  onCodeChange: (code: string) => void;
  // 인증번호가 만료되는 시각 · 다시 보낼 수 있는 시각 (밀리초)
  expiresAt: number;
  resendAt: number;
  // 번호가 틀렸을 때의 문구 (남은 횟수 포함)
  errorMessage: string | null;
  // 5번 틀려서 시간이 남았어도 못 쓰는 번호
  isCodeVoid: boolean;
  isSubmitting: boolean;
  onBackPress: () => void;
  onConfirmPress: () => void;
  onResendPress: () => void;
}

function SignupCodeScreen({
  email,
  code,
  onCodeChange,
  expiresAt,
  resendAt,
  errorMessage,
  isCodeVoid,
  isSubmitting,
  onBackPress,
  onConfirmPress,
  onResendPress,
}: SignupCodeScreenProps) {
  const insets = useSafeAreaInsets();
  const remainingSeconds = useRemainingSeconds(expiresAt);
  const resendSeconds = useRemainingSeconds(resendAt);
  const isExpired = isCodeVoid || remainingSeconds === 0;
  const canResend = resendSeconds === 0 && !isSubmitting;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.screen}
    >
      <SafeAreaView edges={['top']} style={styles.screen}>
        <ScreenHeader title="인증번호 입력" onBackPress={onBackPress} />

        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.guide}>
            <Text style={styles.email}>{email}</Text>
            {` 으로 보낸\n${EMAIL_CODE_LENGTH}자리 인증번호를 입력해 주세요.`}
          </Text>

          <CodeInput
            value={code}
            onChange={onCodeChange}
            hasError={errorMessage !== null || isExpired}
            isDisabled={isExpired || isSubmitting}
          />

          <View style={styles.statusRow}>
            <Text style={styles.status} accessibilityLiveRegion={isExpired ? 'polite' : 'none'}>
              {isExpired
                ? ERROR_MESSAGES.codeExpired
                : `남은 시간 ${formatRemainingTime(remainingSeconds)}`}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !canResend }}
              disabled={!canResend}
              onPress={onResendPress}
              hitSlop={RESEND_HIT_SLOP}
            >
              <Text style={[styles.resend, !canResend && styles.resendDisabled]}>
                {resendSeconds > 0
                  ? `다시 보내기 (${formatRemainingTime(resendSeconds)})`
                  : '다시 보내기'}
              </Text>
            </Pressable>
          </View>
          {errorMessage && !isExpired ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {errorMessage}
            </Text>
          ) : null}
          <Text style={styles.hint}>메일이 안 보이면 스팸함도 확인해 주세요.</Text>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, theme.space.xl) }]}>
          <Button
            label="확인"
            variant="dark"
            onPress={onConfirmPress}
            isDisabled={code.length !== EMAIL_CODE_LENGTH || isExpired || isSubmitting}
          />
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  bodyContent: {
    padding: theme.space.xl,
    gap: theme.space.md,
  },
  guide: {
    ...theme.typography.body15,
    marginBottom: theme.space.md,
    color: theme.color.text.secondary,
  },
  email: {
    ...theme.typography.body15SemiBold,
    color: theme.color.text.primary,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.space.md,
  },
  status: {
    ...theme.typography.caption13,
    flexShrink: 1,
    color: theme.color.status.error,
  },
  resend: {
    ...theme.typography.caption13,
    color: theme.color.text.primary,
    textDecorationLine: 'underline',
  },
  resendDisabled: {
    color: theme.color.text.placeholder,
    textDecorationLine: 'none',
  },
  error: {
    ...theme.typography.small12,
    color: theme.color.status.error,
  },
  hint: {
    ...theme.typography.caption13,
    color: theme.color.text.placeholder,
  },
  footer: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.xl,
  },
});

export default SignupCodeScreen;
