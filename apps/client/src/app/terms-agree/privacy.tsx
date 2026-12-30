import { PRIVACY_TERMS, TERMS_EFFECTIVE_DATE } from '@/constants/terms';
import useGoBack from '@/hooks/common/useGoBack';
import TermsScreen from '@/screens/terms/TermsScreen';

// 약관 동의 화면의 「보기」. 돌아가도 체크 상태는 그대로다.
export default function PrivacyTermsRoute() {
  const goBack = useGoBack('/terms-agree');

  return (
    <TermsScreen
      title="개인정보 수집 · 이용 동의"
      caption={`시행일 ${TERMS_EFFECTIVE_DATE} · [필수]`}
      intro={PRIVACY_TERMS.intro}
      cards={PRIVACY_TERMS.cards}
      articles={PRIVACY_TERMS.sections}
      onBackPress={goBack}
      onConfirmPress={goBack}
    />
  );
}
