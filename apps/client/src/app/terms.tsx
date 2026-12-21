import useGoBack from '@/hooks/common/useGoBack';
import TermsScreen from '@/screens/terms/TermsScreen';
import { TERMS_MOCK } from '@/screens/terms/termsMock';

// 나중에 약관 동의 화면의 "보기"에서도 열리므로, 뒤로는 항상 온 곳으로 돌아간다.
export default function TermsRoute() {
  const goBack = useGoBack('/my-info');

  return <TermsScreen terms={TERMS_MOCK} onBackPress={goBack} />;
}
