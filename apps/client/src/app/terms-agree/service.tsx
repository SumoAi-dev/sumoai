import { SERVICE_TERMS, TERMS_EFFECTIVE_DATE } from '@/constants/terms';
import useGoBack from '@/hooks/common/useGoBack';
import TermsScreen from '@/screens/terms/TermsScreen';

// 약관 동의 화면의 「보기」. 돌아가도 체크 상태는 그대로다.
export default function ServiceTermsRoute() {
  const goBack = useGoBack('/terms-agree');

  return (
    <TermsScreen
      title="서비스 이용약관"
      caption={`시행일 ${TERMS_EFFECTIVE_DATE} · 만 18세 이상 이용`}
      articles={SERVICE_TERMS}
      onBackPress={goBack}
      onConfirmPress={goBack}
    />
  );
}
