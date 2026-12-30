import { normalizeEmail } from '@sumo-ai/shared';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useGoBack from '@/hooks/common/useGoBack';
import useIsMountedRef from '@/hooks/common/useIsMountedRef';
import { postSignupCode } from '@/lib/api';
import { emailErrorMessage, toAppError } from '@/lib/appError';
import { nextSignupStep } from '@/lib/signupDraft';
import { useSignup } from '@/providers/SignupProvider';
import { useToast } from '@/providers/ToastProvider';
import SignupScreen, { type SignupForm } from '@/screens/signup/SignupScreen';

export default function SignupRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const { draft, setDraft, emailError, setEmailError } = useSignup();
  const goBack = useGoBack('/login');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // 상태는 다시 그려진 뒤에야 바뀌어서, 아주 빠른 두 번 누르기는 ref 로 막는다.
  const isSubmittingRef = useRef(false);
  const isMountedRef = useIsMountedRef();

  const handleNextPress = async ({ name, email, password }: SignupForm) => {
    if (isSubmittingRef.current) {
      return;
    }
    const step = nextSignupStep(draft, email, Date.now());
    if (draft && step !== 'sendCode') {
      setDraft({ ...draft, name, password });
      router.push(step === 'agreeTerms' ? '/terms-agree' : '/signup/code');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const { expiresIn, resendIn } = await postSignupCode(email);
      // 기다리는 사이 가입을 그만두고 나갔으면, 비운 값을 되살리거나 화면을 옮기지 않는다
      if (!isMountedRef.current) {
        return;
      }
      const now = Date.now();
      setDraft({
        name,
        email: normalizeEmail(email),
        password,
        codeExpiresAt: now + expiresIn * 1000,
        resendAt: now + resendIn * 1000,
        isCodeVoid: false,
        signupToken: null,
      });
      router.push('/signup/code');
    } catch (error) {
      if (!isMountedRef.current) {
        return;
      }
      const appError = toAppError(error);
      const reason = emailErrorMessage(appError);
      if (reason) {
        setEmailError(reason);
        return;
      }
      console.warn('[signup] 인증번호 보내기 실패', appError, error);
      showToast(
        appError.code === 'TOO_MANY_REQUESTS'
          ? ERROR_MESSAGES.tooManyRequests
          : ERROR_MESSAGES.codeSendFailed,
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  // 비밀번호를 메모리에 남겨 두지 않도록, 가입을 그만두고 나가면 비운다.
  const handleBackPress = () => {
    setDraft(null);
    setEmailError(null);
    goBack();
  };

  return (
    <SignupScreen
      onBackPress={handleBackPress}
      onNextPress={(form) => void handleNextPress(form)}
      isSubmitting={isSubmitting}
      emailServerError={emailError}
      onEmailChange={() => setEmailError(null)}
    />
  );
}
