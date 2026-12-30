import type { DevUser } from '@sumo-ai/shared';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useDevUsersQuery from '@/hooks/queries/useDevUsersQuery';
import { toAppError, type AppError } from '@/lib/appError';
import { useAuth, type SignInResult } from '@/providers/AuthProvider';
import { useSignup } from '@/providers/SignupProvider';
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

// 화면에 토스트로 알릴 문구. 한 이메일은 가입한 방법으로만 로그인할 수 있어서 어디로 들어갈지 알려 준다.
function loginErrorMessage({ kind, code }: AppError): string {
  // 서버에 닿지 못하면 code 가 없어서 종류를 먼저 본다
  if (kind === 'network') {
    return ERROR_MESSAGES.loginNetwork;
  }
  switch (code) {
    case 'ACCOUNT_SUSPENDED':
      return ERROR_MESSAGES.accountSuspended;
    case 'EMAIL_USED_BY_PASSWORD':
      return ERROR_MESSAGES.emailUsedByPassword;
    case 'EMAIL_TAKEN':
      return ERROR_MESSAGES.emailTaken;
    case 'TOO_MANY_REQUESTS':
      return ERROR_MESSAGES.loginLocked;
    case 'GOOGLE_TOKEN_INVALID':
      return ERROR_MESSAGES.googleLoginFailed;
    default:
      return ERROR_MESSAGES.loginFailed;
  }
}

export default function LoginRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const {
    signInWithGoogle,
    signInWithEmail,
    signInAsDevUser,
    signInWithMock,
    hasWithdrawn,
    clearWithdrawNotice,
  } = useAuth();
  const { setDraft } = useSignup();
  // 사람이 누른 로그인을 기다리는 중. 그동안 입력칸과 회원가입 링크를 잠근다.
  const [isSigningIn, setIsSigningIn] = useState(false);
  const { data: devUsersData } = useDevUsersQuery();
  const devUsers = devUsersData?.users ?? [];
  // 지금 기다리는 서버 로그인. 사람이 누른 로그인(manual)을 기다리는 중이면 다시 들어온 요청을 무시한다
  // (같은 버튼 두 번 누르기 막기). 자동 로그인(auto)을 기다리는 중에 사람이 고른 로그인은 막지 않는다.
  // 둘 다 서버에 가도 AuthProvider 가 나중에 시작한 쪽(사람이 고른 것)만 적용한다.
  const pendingSignIn = useRef<'none' | 'auto' | 'manual'>('none');

  // 구글 · 이메일 · 개발용 로그인이 같이 쓰는 순서.
  // 이미 약관에 동의한 사람은 그대로 로그인 상태가 되어 _layout 이 첫 화면으로 보낸다.
  // 처음 온 사람은 약관 동의 화면으로 간다.
  // 기다리는 사이 다른 로그인으로 바뀐 늦은 응답(isCurrent: false)이면 아무것도 하지 않는다.
  // 이메일이나 비밀번호가 틀렸으면 토스트 대신 'wrong' 을 돌려줘서 칸 아래에 알리게 한다.
  const runSignIn = async (
    signIn: () => Promise<SignInResult>,
    isAuto = false,
  ): Promise<'done' | 'wrong'> => {
    if (isAuto && pendingSignIn.current !== 'none') {
      return 'done';
    }
    const kind = isAuto ? 'auto' : 'manual';
    pendingSignIn.current = kind;
    clearWithdrawNotice();
    // 이메일 가입을 하다가 돌아와 로그인하면, 약관 동의 화면이 하던 가입을 이어 가지 않게 비운다.
    setDraft(null);
    try {
      const { isCurrent, hasAgreedTerms } = await signIn();
      if (isCurrent && !hasAgreedTerms) {
        router.push('/terms-agree');
      }
    } catch (error) {
      const appError = toAppError(error);
      if (appError.code === 'LOGIN_FAILED') {
        return 'wrong';
      }
      console.warn('[login] 서버 로그인 실패', appError, error);
      showToast(loginErrorMessage(appError));
    } finally {
      // 자동 로그인이 끝나도, 그사이 시작된 사람의 로그인 표시는 지우지 않는다
      if (pendingSignIn.current === kind) {
        pendingSignIn.current = 'none';
      }
    }
    return 'done';
  };

  // 사람이 누른 로그인. 응답이 올 때까지 화면을 잠그고, 그사이 또 누른 것은 무시한다.
  const runManualSignIn = async (signIn: () => Promise<SignInResult>) => {
    cancelDevAutoLogin();
    if (pendingSignIn.current === 'manual') {
      return 'done';
    }
    setIsSigningIn(true);
    try {
      return await runSignIn(signIn);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEmailSignIn = (email: string, password: string) =>
    runManualSignIn(() => signInWithEmail({ email, password }));

  const handleSignupPress = () => {
    cancelDevAutoLogin();
    clearWithdrawNotice();
    router.push('/signup');
  };

  // 웹: 구글 로그인으로 받은 ID 토큰을 서버에 보낸다.
  // 구글 창을 사용자가 닫으면 이 함수가 불리지 않으므로 아무 문구도 뜨지 않는다.
  const handleGoogleIdToken = (idToken: string) => {
    void runManualSignIn(() => signInWithGoogle(idToken));
  };

  const handleDevUserPress = (user: DevUser) => {
    void runManualSignIn(() => signInAsDevUser(user.id));
  };

  // 폰(Expo Go): 구글 로그인을 붙이기 전까지 가짜 로그인으로 화면을 확인한다.
  const handleGoogleSignInPress = () => {
    cancelDevAutoLogin();
    clearWithdrawNotice();
    setDraft(null);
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
    cancelDevAutoLogin();
    void runSignIn(() => signInAsDevUser(autoLoginUser.id), true);
  });

  return (
    <LoginScreen
      onEmailSignIn={handleEmailSignIn}
      isSigningIn={isSigningIn}
      onSignupPress={handleSignupPress}
      onGoogleSignInPress={handleGoogleSignInPress}
      onGoogleIdToken={handleGoogleIdToken}
      // 웹: 구글 버튼을 누른 순간. 구글 창을 닫더라도 그 뒤에 자동 로그인이 끼어들지 않게 한다.
      onGoogleSignInStart={cancelDevAutoLogin}
      withdrawNotice={hasWithdrawn ? '탈퇴했어요. 이용해 주셔서 고마워요' : null}
      devUsers={devUsers}
      onDevUserPress={handleDevUserPress}
    />
  );
}
