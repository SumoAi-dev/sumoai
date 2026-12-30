import { Redirect, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useGoBack from '@/hooks/common/useGoBack';
import { postSignupCode, postVerifySignupCode } from '@/lib/api';
import { detailReason, emailErrorMessage, toAppError } from '@/lib/appError';
import { useSignup } from '@/providers/SignupProvider';
import { useToast } from '@/providers/ToastProvider';
import SignupCodeScreen from '@/screens/signup/SignupCodeScreen';

export default function SignupCodeRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const { draft, setDraft, setEmailError } = useSignup();
  const goBack = useGoBack('/signup');
  const [code, setCode] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCodeVoid, setIsCodeVoid] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  // 주소로 바로 열거나 새로고침하면 입력한 값이 없으므로 처음부터 시작한다.
  if (!draft) {
    return <Redirect href="/signup" />;
  }

  // 확인 · 다시 보내기가 겹치지 않게 한 번에 하나만 보낸다.
  const runOnce = async (work: () => Promise<void>) => {
    if (isSubmittingRef.current) {
      return;
    }
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      await work();
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleConfirmPress = () =>
    runOnce(async () => {
      try {
        const { signupToken } = await postVerifySignupCode({ email: draft.email, code });
        setDraft({ ...draft, signupToken });
        // 약관 동의에서 뒤로 가면 다 쓴 인증번호 화면이 아니라 회원가입 화면으로 가게 바꿔 끼운다.
        router.replace('/terms-agree');
      } catch (error) {
        const appError = toAppError(error);
        if (appError.code === 'EMAIL_CODE_INVALID') {
          setErrorMessage(detailReason(appError, 'code') ?? ERROR_MESSAGES.codeWrong);
        } else if (appError.code === 'EMAIL_CODE_EXPIRED') {
          setIsCodeVoid(true);
        } else {
          console.warn('[signup] 인증번호 확인 실패', appError, error);
          showToast(ERROR_MESSAGES.codeVerifyFailed);
        }
      }
    });

  const handleResendPress = () =>
    runOnce(async () => {
      try {
        const { expiresIn, resendIn } = await postSignupCode(draft.email);
        const now = Date.now();
        setDraft({
          ...draft,
          codeExpiresAt: now + expiresIn * 1000,
          resendAt: now + resendIn * 1000,
        });
        setCode('');
        setErrorMessage(null);
        setIsCodeVoid(false);
      } catch (error) {
        const appError = toAppError(error);
        const reason = emailErrorMessage(appError);
        if (reason) {
          // 그사이 이 이메일로 가입됐다 → 회원가입 화면의 이메일 칸에 알린다
          setEmailError(reason);
          goBack();
          return;
        }
        console.warn('[signup] 인증번호 다시 보내기 실패', appError, error);
        showToast(
          appError.code === 'TOO_MANY_REQUESTS'
            ? ERROR_MESSAGES.tooManyRequests
            : ERROR_MESSAGES.codeSendFailed,
        );
      }
    });

  const handleCodeChange = (text: string) => {
    setCode(text);
    setErrorMessage(null);
  };

  return (
    <SignupCodeScreen
      email={draft.email}
      code={code}
      onCodeChange={handleCodeChange}
      expiresAt={draft.codeExpiresAt}
      resendAt={draft.resendAt}
      errorMessage={errorMessage}
      isCodeVoid={isCodeVoid}
      isSubmitting={isSubmitting}
      onBackPress={goBack}
      onConfirmPress={() => void handleConfirmPress()}
      onResendPress={() => void handleResendPress()}
    />
  );
}
