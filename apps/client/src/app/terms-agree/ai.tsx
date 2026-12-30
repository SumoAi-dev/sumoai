import { AI_ANALYSIS_TERMS, TERMS_EFFECTIVE_DATE } from '@/constants/terms';
import useGoBack from '@/hooks/common/useGoBack';
import TermsScreen from '@/screens/terms/TermsScreen';

// 약관 동의 화면의 「보기」. 돌아가도 체크 상태는 그대로다.
export default function AiAnalysisTermsRoute() {
  const goBack = useGoBack('/terms-agree');

  return (
    <TermsScreen
      title="AI 대화 분석 동의"
      caption={`시행일 ${TERMS_EFFECTIVE_DATE} · [필수]`}
      intro={AI_ANALYSIS_TERMS.intro}
      cards={AI_ANALYSIS_TERMS.cards}
      articles={AI_ANALYSIS_TERMS.sections}
      onBackPress={goBack}
      onConfirmPress={goBack}
    />
  );
}
