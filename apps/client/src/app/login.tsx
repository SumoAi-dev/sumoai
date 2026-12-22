import { useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import LoginScreen from '@/screens/login/LoginScreen';

export default function LoginRoute() {
  const router = useRouter();
  const { signInWithGoogle, hasWithdrawn, clearWithdrawNotice } = useAuth();

  const handleGoogleSignInPress = () => {
    clearWithdrawNotice();
    signInWithGoogle();
    // TODO(백엔드): 이미 가입한 사람(hasAgreedTerms)은 약관 동의를 건너뛰고 바로 completeSignUp()
    router.push('/terms-agree');
  };

  return (
    <LoginScreen
      onGoogleSignInPress={handleGoogleSignInPress}
      withdrawNotice={hasWithdrawn ? '탈퇴했어요. 이용해 주셔서 고마워요' : null}
    />
  );
}
