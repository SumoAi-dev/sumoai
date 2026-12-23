import type { DevUser } from '@sumo-ai/shared';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useDevUsersQuery from '@/hooks/queries/useDevUsersQuery';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import LoginScreen from '@/screens/login/LoginScreen';

// 개발용 자동 로그인: 이 값(시드의 providerUserId, 예: seed-1)과 같은 사용자로 앱을 켜자마자 로그인한다.
// 비워 두면 자동 로그인하지 않는다.
const DEV_AUTO_LOGIN_PROVIDER_USER_ID = process.env.EXPO_PUBLIC_DEV_AUTO_LOGIN ?? '';

// 자동 로그인은 앱을 켠 뒤 한 번만 한다. 로그아웃해서 이 화면에 다시 와도 또 로그인하지 않게
// 컴포넌트 밖(앱이 켜져 있는 동안 유지되는 곳)에 기록한다.
let hasTriedDevAutoLogin = false;

// 사용자가 직접 로그인 방법을 고르면, 목록이 늦게 도착해도 자동 로그인이 끼어들지 않게 한다.
function cancelDevAutoLogin() {
  hasTriedDevAutoLogin = true;
}

export default function LoginRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const { signInWithGoogle, signInAsDevUser, signInWithMock, hasWithdrawn, clearWithdrawNotice } =
    useAuth();
  const { data: devUsersData } = useDevUsersQuery();
  const devUsers = devUsersData?.users ?? [];
  // 서버 로그인을 기다리는 중이면 다시 들어온 요청을 무시한다 (같은 버튼 두 번 누르기 막기)
  const isSigningIn = useRef(false);

  // 구글 로그인 · 개발용 로그인이 같이 쓰는 순서.
  // 이미 약관에 동의한 사람은 그대로 로그인 상태가 되어 _layout 이 첫 화면으로 보낸다.
  // 처음 온 사람은 약관 동의 화면으로 간다.
  const runSignIn = async (signIn: () => Promise<{ hasAgreedTerms: boolean }>) => {
    if (isSigningIn.current) {
      return;
    }
    isSigningIn.current = true;
    clearWithdrawNotice();
    try {
      const { hasAgreedTerms } = await signIn();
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

  // 웹: 구글 로그인으로 받은 ID 토큰을 서버에 보낸다.
  // 구글 창을 사용자가 닫으면 이 함수가 불리지 않으므로 아무 문구도 뜨지 않는다.
  const handleGoogleIdToken = (idToken: string) => {
    cancelDevAutoLogin();
    void runSignIn(() => signInWithGoogle(idToken));
  };

  const handleDevUserPress = (user: DevUser) => {
    cancelDevAutoLogin();
    void runSignIn(() => signInAsDevUser(user.id));
  };

  // 폰(Expo Go): 구글 로그인을 붙이기 전까지 가짜 로그인으로 화면을 확인한다.
  const handleGoogleSignInPress = () => {
    cancelDevAutoLogin();
    clearWithdrawNotice();
    signInWithMock();
    router.push('/terms-agree');
  };

  // 사용자 목록이 오면, 자동 로그인 대상이 그 안에 있을 때 한 번만 로그인한다.
  const autoLoginUser = DEV_AUTO_LOGIN_PROVIDER_USER_ID
    ? devUsers.find((user) => user.providerUserId === DEV_AUTO_LOGIN_PROVIDER_USER_ID)
    : undefined;
  useEffect(() => {
    if (!autoLoginUser || hasTriedDevAutoLogin) {
      return;
    }
    handleDevUserPress(autoLoginUser);
  });

  return (
    <LoginScreen
      onGoogleSignInPress={handleGoogleSignInPress}
      onGoogleIdToken={handleGoogleIdToken}
      withdrawNotice={hasWithdrawn ? '탈퇴했어요. 이용해 주셔서 고마워요' : null}
      devUsers={devUsers}
      onDevUserPress={handleDevUserPress}
    />
  );
}
