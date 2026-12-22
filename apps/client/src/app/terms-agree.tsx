import { useRouter } from 'expo-router';
import useGoBack from '@/hooks/common/useGoBack';
import { useAuth } from '@/providers/AuthProvider';
import TermsAgreeScreen from '@/screens/terms-agree/TermsAgreeScreen';

export default function TermsAgreeRoute() {
  const router = useRouter();
  const { completeSignUp } = useAuth();
  const goBack = useGoBack('/login');

  // 로그인 상태가 되면 _layout 이 로그인 전 화면 묶음을 없애고 첫 화면을 보여 준다.
  // 그래서 여기서 따로 이동하지 않는다. 뒤로 가기를 눌러도 로그인 화면으로 돌아갈 수 없다.
  return (
    <TermsAgreeScreen
      onBackPress={goBack}
      onTermsViewPress={() => router.push('/terms')}
      onAgreePress={completeSignUp}
    />
  );
}
