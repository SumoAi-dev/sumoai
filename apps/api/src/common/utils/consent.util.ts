import { REQUIRED_CONSENTS } from '#common/constants/consent.constant.ts';

type Consent = { type: string; version: string };

// 필수 약관의 현재 버전에 모두 동의했는지
export function hasAgreedRequiredConsents(agreed: readonly Consent[]): boolean {
  return REQUIRED_CONSENTS.every((required) =>
    agreed.some(
      (consent) => consent.type === required.type && consent.version === required.version,
    ),
  );
}
