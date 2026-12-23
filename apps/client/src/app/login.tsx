import { useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import LoginScreen from '@/screens/login/LoginScreen';

export default function LoginRoute() {
  const router = useRouter();
  const { signInWithGoogle, signInWithMock, hasWithdrawn, clearWithdrawNotice } = useAuth();

  // 웹: 구글 로그인으로 받은 ID 토큰을 서버에 보낸다.
  // 이미 약관에 동의한 사람은 그대로 로그인 상태가 되어 _layout 이 첫 화면으로 보낸다.
  // 처음 온 사람은 약관 동의 화면으로 간다.
  const handleGoogleIdToken = async (idToken: string) => {
    clearWithdrawNotice();
    try {
      const { hasAgreedTerms } = await signInWithGoogle(idToken);
      if (!hasAgreedTerms) {
        router.push('/terms-agree');
      }
    } catch (error) {
      console.warn('[login] 서버 로그인 실패', error);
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
