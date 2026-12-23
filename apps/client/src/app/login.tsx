import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import LoginScreen from '@/screens/login/LoginScreen';

export default function LoginRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const { signInWithGoogle, signInWithMock, hasWithdrawn, clearWithdrawNotice } = useAuth();
  // 서버 로그인을 기다리는 중이면 다시 들어온 요청을 무시한다 (같은 버튼 두 번 누르기 막기)
  const isSigningIn = useRef(false);

  // 웹: 구글 로그인으로 받은 ID 토큰을 서버에 보낸다.
  // 이미 약관에 동의한 사람은 그대로 로그인 상태가 되어 _layout 이 첫 화면으로 보낸다.
  // 처음 온 사람은 약관 동의 화면으로 간다.
  // 구글 창을 사용자가 닫으면 이 함수가 불리지 않으므로 아무 문구도 뜨지 않는다.
  const handleGoogleIdToken = async (idToken: string) => {
    if (isSigningIn.current) {
      return;
    }
    isSigningIn.current = true;
    clearWithdrawNotice();
    try {
      const { hasAgreedTerms } = await signInWithGoogle(idToken);
      if (!hasAgreedTerms) {
        router.push('/terms-agree');
      }
    } catch (error) {
      // 인터넷 끊김 · 서버 오류 · 구글 토큰 확인 실패 모두 같은 안내 (지시서 2-1)
      console.warn('[login] 서버 로그인 실패', toAppError(error), error);
      showToast(ERROR_MESSAGES.loginFailed);
    } finally {
      isSigningIn.current = false;
    }
  };

  // 폰(Expo Go): 구글 로그인을 붙이기 전까지 가짜 로그인으로 화면을 확인한다.
  const handleGoogleSignInPress = () => {
    clearWithdrawNotice();
    signInWithMock();
    router.push('/terms-agree');
  };

  return (
    <LoginScreen
      onGoogleSignInPress={handleGoogleSignInPress}
      onGoogleIdToken={(idToken) => void handleGoogleIdToken(idToken)}
      withdrawNotice={hasWithdrawn ? '탈퇴했어요. 이용해 주셔서 고마워요' : null}
    />
  );
}
