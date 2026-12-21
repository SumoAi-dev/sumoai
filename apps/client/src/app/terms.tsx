import useGoBack from '@/hooks/common/useGoBack';
import { useAuth } from '@/providers/AuthProvider';
import TermsScreen from '@/screens/terms/TermsScreen';
import { TERMS_MOCK } from '@/screens/terms/termsMock';

// 내 정보와 약관 동의 "보기" 두 곳에서 열리므로, 뒤로는 항상 온 곳으로 돌아간다.
// 링크로 바로 열어서 온 곳이 없으면, 로그인 여부에 맞는 화면으로 간다.
// (로그아웃 상태에서 내 정보로 보내면 Protected 에 막혀 아무 일도 일어나지 않는다.)
export default function TermsRoute() {
  const { isLoggedIn } = useAuth();
  const goBack = useGoBack(isLoggedIn ? '/my-info' : '/login');

  return <TermsScreen terms={TERMS_MOCK} onBackPress={goBack} />;
}
