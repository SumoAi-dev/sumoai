import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useGoBack from '@/hooks/common/useGoBack';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import AdminLoginScreen from '@/screens/admin-login/AdminLoginScreen';

function toErrorMessage(error: unknown): string {
  const { kind, code } = toAppError(error);
  if (code === 'ADMIN_LOGIN_FAILED') return ERROR_MESSAGES.adminLoginFailed;
  if (code === 'TOO_MANY_ATTEMPTS') return ERROR_MESSAGES.adminLoginBlocked;
  return kind === 'network' ? ERROR_MESSAGES.network : ERROR_MESSAGES.loginFailed;
}

export default function AdminLoginRoute() {
  const router = useRouter();
  const { signInAsAdmin, clearWithdrawNotice } = useAuth();
  const goBack = useGoBack('/login');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 성공하면 _layout 이 첫 화면으로 보낸다. 처음 로그인했으면 약관 동의부터 받는다.
  const handleSubmit = async (email: string, password: string) => {
    setIsSubmitting(true);
    setErrorMessage(null);
    clearWithdrawNotice();
    try {
      const { isCurrent, hasAgreedTerms } = await signInAsAdmin(email, password);
      if (isCurrent && !hasAgreedTerms) {
        router.push('/terms-agree');
      }
    } catch (error) {
      setErrorMessage(toErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminLoginScreen
      onBackPress={goBack}
      onSubmit={(email, password) => void handleSubmit(email, password)}
      isSubmitting={isSubmitting}
      errorMessage={errorMessage}
    />
  );
}
