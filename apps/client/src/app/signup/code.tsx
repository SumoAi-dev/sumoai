import { Redirect, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useGoBack from '@/hooks/common/useGoBack';
import useIsMountedRef from '@/hooks/common/useIsMountedRef';
import { postSignupCode, postVerifySignupCode } from '@/lib/api';
import { detailReason, emailErrorMessage, toAppError } from '@/lib/appError';
import type { SignupDraft } from '@/lib/signupDraft';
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
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const isMountedRef = useIsMountedRef();

  // 주소로 바로 열거나 새로고침하면 입력한 값이 없으므로 처음부터 시작한다.
  if (!draft) {
    return <Redirect href="/signup" />;
  }

  // 서버 응답을 가입 값에 적는다. 기다리는 사이 화면을 나갔어도 적어 둬야 돌아왔을 때 서버와 맞는다.
  // 그사이 가입을 그만뒀거나 인증번호를 새로 받았으면 옛 응답이므로 버린다.
  const updateDraft = (changes: Partial<SignupDraft>) => {
    setDraft((current) =>
      current?.codeExpiresAt === draft.codeExpiresAt ? { ...current, ...changes } : current,
    );
  };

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
        updateDraft({ signupToken });
        if (isMountedRef.current) {
          // 약관 동의에서 뒤로 가면 다 쓴 인증번호 화면이 아니라 회원가입 화면으로 가게 바꿔 끼운다.
          router.replace('/terms-agree');
        }
      } catch (error) {
        const appError = toAppError(error);
        if (appError.code === 'EMAIL_CODE_EXPIRED') {
          updateDraft({ isCodeVoid: true });
        } else if (!isMountedRef.current) {
          return;
        } else if (appError.code === 'EMAIL_CODE_INVALID') {
          setErrorMessage(detailReason(appError, 'code') ?? ERROR_MESSAGES.codeWrong);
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
        updateDraft({
          codeExpiresAt: now + expiresIn * 1000,
          resendAt: now + resendIn * 1000,
          isCodeVoid: false,
        });
        setCode('');
        setErrorMessage(null);
      } catch (error) {
        const appError = toAppError(error);
        // 새 번호를 보내다 실패하면 서버가 먼저 보낸 번호도 지운다. 화면에서도 못 쓰는 번호로 표시한다.
        if (appError.code === 'MAIL_SEND_FAILED') {
          updateDraft({ isCodeVoid: true });
        }
        if (!isMountedRef.current) {
          return;
        }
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
      isCodeVoid={draft.isCodeVoid}
      isSubmitting={isSubmitting}
      onBackPress={goBack}
      onConfirmPress={() => void handleConfirmPress()}
      onResendPress={() => void handleResendPress()}
    />
  );
}
