import useGoBack from '@/hooks/common/useGoBack';
import { useAuth } from '@/providers/AuthProvider';
import { SERVICE_TERMS, TERMS_EFFECTIVE_DATE } from '@/constants/terms';
import TermsScreen from '@/screens/terms/TermsScreen';

// 내 정보에서 여는 이용약관. 약관 동의의 「보기」(/terms-agree/service)와 같은 약관이고 「확인」 버튼만 없다.
// 링크로 바로 열어서 온 곳이 없으면, 로그인 여부에 맞는 화면으로 간다.
// (로그아웃 상태에서 내 정보로 보내면 Protected 에 막혀 아무 일도 일어나지 않는다.)
export default function TermsRoute() {
  const { isLoggedIn } = useAuth();
  const goBack = useGoBack(isLoggedIn ? '/my-info' : '/login');

  return (
    <TermsScreen
      title="이용약관"
      caption={`시행일 ${TERMS_EFFECTIVE_DATE} · 만 18세 이상 이용`}
      articles={SERVICE_TERMS}
      onBackPress={goBack}
    />
  );
}
