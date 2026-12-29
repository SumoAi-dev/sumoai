import type { SignupRequest } from '@sumo-ai/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useGoBack from '@/hooks/common/useGoBack';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import SignupScreen from '@/screens/signup/SignupScreen';

export default function SignupRoute() {
  const router = useRouter();
  const goBack = useGoBack('/login');
  const { signUpWithEmail, clearWithdrawNotice } = useAuth();
  const { showToast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailServerError, setEmailServerError] = useState<string | null>(null);

  const handleSubmit = async (request: SignupRequest) => {
    setIsSubmitting(true);
    clearWithdrawNotice();
    try {
      const { isCurrent } = await signUpWithEmail(request);
      if (isCurrent) {
        // 이미 가입했으므로, 약관 화면에서 뒤로 가면 가입 화면이 아니라 로그인 화면으로 간다.
        router.replace('/terms-agree');
      }
    } catch (error) {
      const { kind, code } = toAppError(error);
      if (code === 'EMAIL_ALREADY_USED') {
        setEmailServerError(ERROR_MESSAGES.emailAlreadyUsed);
      } else {
        showToast(kind === 'network' ? ERROR_MESSAGES.network : ERROR_MESSAGES.signupFailed);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SignupScreen
      onBackPress={goBack}
      onSubmit={(request) => void handleSubmit(request)}
      isSubmitting={isSubmitting}
      emailServerError={emailServerError}
      onEmailChange={() => setEmailServerError(null)}
    />
  );
}
