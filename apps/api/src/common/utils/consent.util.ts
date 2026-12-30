import { REQUIRED_CONSENTS } from '#common/constants/consent.constant.ts';
import { HttpError } from '#common/errors/http-error.util.ts';

type Consent = { type: string; version: string };

// 필수 약관의 현재 버전에 모두 동의했는지
export function hasAgreedRequiredConsents(agreed: readonly Consent[]): boolean {
  return REQUIRED_CONSENTS.every((required) =>
    agreed.some(
      (consent) => consent.type === required.type && consent.version === required.version,
    ),
  );
}

// 앱이 보낸 동의가 지금 약관 버전과 같고 필수 약관이 모두 있는지. 아니면 에러를 던진다.
export function assertRequiredConsents(consents: readonly Consent[]): void {
  const isOutdated = consents.some(
    (consent) =>
      REQUIRED_CONSENTS.find((required) => required.type === consent.type)?.version !==
      consent.version,
  );
  if (isOutdated) {
    throw new HttpError(409, 'OUTDATED_TERMS', '약관이 바뀌었어요. 새 약관을 확인해 주세요.');
  }
  if (!hasAgreedRequiredConsents(consents)) {
    throw new HttpError(400, 'REQUIRED_TERMS_MISSING', '필수 약관에 모두 동의해야 합니다.');
  }
}
