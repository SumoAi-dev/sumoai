import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useGoBack from '@/hooks/common/useGoBack';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import TermsAgreeScreen from '@/screens/terms-agree/TermsAgreeScreen';

export default function TermsAgreeRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const { completeSignUp } = useAuth();
  const goBack = useGoBack('/login');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 서버에 동의를 저장한다. 실패하면 체크 상태는 그대로 두고 토스트로 알린다 (지시서 2-1).
  const handleAgreePress = async () => {
    if (isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      await completeSignUp();
    } catch (error) {
      const appError = toAppError(error);
      console.warn('[terms-agree] 약관 동의 저장 실패', appError, error);
      // [제안] 시안 없음: 약관이 바뀌었으면(409 OUTDATED_TERMS) 다른 안내를 보여 준다.
      showToast(
        appError.code === 'OUTDATED_TERMS'
          ? ERROR_MESSAGES.termsOutdated
          : ERROR_MESSAGES.termsSaveFailed,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // 로그인 상태가 되면 _layout 이 로그인 전 화면 묶음을 없애고 첫 화면을 보여 준다.
  // 그래서 여기서 따로 이동하지 않는다. 뒤로 가기를 눌러도 로그인 화면으로 돌아갈 수 없다.
  return (
    <TermsAgreeScreen
      onBackPress={goBack}
      onTermsViewPress={() => router.push('/terms')}
      onAgreePress={() => void handleAgreePress()}
      isSubmitting={isSubmitting}
    />
  );
}
