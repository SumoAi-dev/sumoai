import type { ConsentType } from '@sumo-ai/shared';

// 가입할 때 꼭 동의해야 하는 약관. 앱의 약관 동의 화면(이용약관 · 개인정보 수집 · 이용)과 맞춘다.
// 약관 내용이 바뀌면 version 을 올린다. 그러면 모두 다시 동의해야 hasAgreedTerms 가 true 가 된다.
export const REQUIRED_CONSENTS: readonly { type: ConsentType; version: string }[] = [
  { type: 'terms', version: '2026-12-01' },
  { type: 'privacy', version: '2026-12-01' },
];
