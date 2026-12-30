import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useGoBack from '@/hooks/common/useGoBack';
import { emailErrorMessage, toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { useSignup } from '@/providers/SignupProvider';
import { useToast } from '@/providers/ToastProvider';
import TermsAgreeScreen, { type TermsDocumentType } from '@/screens/terms-agree/TermsAgreeScreen';

const TERMS_VIEW_PATHS = {
  terms: '/terms-agree/service',
  privacy: '/terms-agree/privacy',
  ai_processing: '/terms-agree/ai',
} as const satisfies Record<TermsDocumentType, string>;

export default function TermsAgreeRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const { hasSession, completeSignUp, signUpWithEmail } = useAuth();
  const { draft, setDraft, setEmailError } = useSignup();
  const goBack = useGoBack('/login');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // 회원가입 화면으로 돌아가는 중. 이때는 아래의 로그인 화면으로 보내기가 끼어들지 않게 한다.
  const [isReturningToSignup, setIsReturningToSignup] = useState(false);

  // 이메일 가입은 동의까지 마친 지금 계정을 만든다. 쓸 수 없는 이메일이거나 시간이 지났으면
  // 회원가입 화면으로 돌아가 알리고 true 를 돌려준다.
  const returnToSignup = (error: unknown): boolean => {
    const appError = toAppError(error);
    const reason = emailErrorMessage(appError);
    if (!reason && appError.code !== 'SIGNUP_TOKEN_INVALID') {
      return false;
    }
    setIsReturningToSignup(true);
    setDraft(null);
    if (reason) {
      setEmailError(reason);
    } else {
      showToast(ERROR_MESSAGES.signupTokenExpired);
    }
    router.dismissTo('/signup');
    return true;
  };

  // 서버에 동의를 저장한다(이메일 가입이면 계정도 만든다). 실패하면 체크 상태는 그대로 두고 토스트로 알린다 (지시서 2-1).
  const handleAgreePress = async () => {
    if (isSubmitting) {
      return;
    }
    setIsSubmitting(true);
    try {
      if (draft?.signupToken) {
        const { name, password, signupToken } = draft;
        const { isCurrent } = await signUpWithEmail({ name, password, signupToken });
        // 기다리는 사이 다른 로그인으로 바뀌었으면, 그쪽 화면을 건드리지 않는다
        if (!isCurrent) {
          return;
        }
        setDraft(null);
      } else {
        await completeSignUp();
      }
    } catch (error) {
      if (draft && returnToSignup(error)) {
        return;
      }
      const appError = toAppError(error);
      console.warn('[terms-agree] 약관 동의 저장 실패', appError, error);
      // [제안] 시안 없음: 약관이 바뀌었으면(409 OUTDATED_TERMS) 다른 안내를 보여 준다.
      showToast(
        appError.code === 'OUTDATED_TERMS'
          ? ERROR_MESSAGES.termsOutdated
          : draft
            ? ERROR_MESSAGES.signupFailed
            : ERROR_MESSAGES.termsSaveFailed,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // 새로고침하면 로그인도 하던 가입도 사라진다. 동의를 저장할 사람이 없으므로 로그인 화면에서 다시 시작한다.
  if (!hasSession && !draft?.signupToken && !isReturningToSignup) {
    return <Redirect href="/login" />;
  }

  // 로그인 상태가 되면 _layout 이 로그인 전 화면 묶음을 없애고 첫 화면을 보여 준다.
  // 그래서 여기서 따로 이동하지 않는다. 뒤로 가기를 눌러도 로그인 화면으로 돌아갈 수 없다.
  return (
    <TermsAgreeScreen
      onBackPress={goBack}
      onTermsViewPress={(type) => router.push(TERMS_VIEW_PATHS[type])}
      onAgreePress={() => void handleAgreePress()}
      isSubmitting={isSubmitting}
    />
  );
}
