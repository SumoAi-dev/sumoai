// 내 정보(사용자) API 의 요청 · 응답 타입. client 와 api 가 같이 쓴다.
import type { AuthUser } from './auth.ts';

// 필수 동의 종류. 앱의 약관 동의 화면(만 18세 이상 · 이용약관 · 개인정보 수집 · 이용 · AI 대화 분석)과 같다.
export type ConsentType = 'age' | 'terms' | 'privacy' | 'ai_processing';

// 가입할 때 꼭 동의해야 하는 약관과 현재 버전. 서버(동의 여부 계산)와 앱(동의 저장 요청)이 같이 쓴다.
// 약관 내용이 바뀌면 version 을 올린다. 그러면 모두 다시 동의해야 hasAgreedTerms 가 true 가 된다.
export const REQUIRED_CONSENTS: readonly { type: ConsentType; version: string }[] = [
  { type: 'age', version: '2026-12-01' },
  { type: 'terms', version: '2026-12-01' },
  { type: 'privacy', version: '2026-12-01' },
  { type: 'ai_processing', version: '2026-12-01' },
];

// 닉네임 규칙 (시안 「오류 · 닉네임 규칙」). 앞뒤 공백을 뺀 뒤 2~10자, 한글 · 영문 · 숫자만.
export const NICKNAME_MIN_LENGTH = 2;
export const NICKNAME_MAX_LENGTH = 10;
export const NICKNAME_PATTERN = /^[가-힣a-zA-Z0-9]+$/;

export type NicknameProblem = 'length' | 'characters';

// 앱(입력할 때마다)과 서버(저장할 때)가 같은 규칙으로 검사한다. 문제가 없으면 null.
// 길이를 먼저 본다. 예) '홍' → length, '홍 길동' → characters, '길동!' → characters
export function getNicknameProblem(nickname: string): NicknameProblem | null {
  const trimmed = nickname.trim();
  if (trimmed.length < NICKNAME_MIN_LENGTH || trimmed.length > NICKNAME_MAX_LENGTH) {
    return 'length';
  }
  if (!NICKNAME_PATTERN.test(trimmed)) {
    return 'characters';
  }
  return null;
}

// 칸 아래에 보여 주는 문구. 서버의 VALIDATION_FAILED details[].reason 도 같은 문구다.
export const NICKNAME_PROBLEM_MESSAGES: Record<NicknameProblem, string> = {
  length: `닉네임은 ${NICKNAME_MIN_LENGTH}~${NICKNAME_MAX_LENGTH}자로 입력해 주세요`,
  characters: '한글 · 영문 · 숫자만 쓸 수 있어요 (띄어쓰기 · 특수문자 X)',
};

// POST /users/me/consents
// 앱이 보여 준 약관의 종류 · 버전을 보낸다. 서버의 현재 버전과 다르면 409 OUTDATED_TERMS.
export type AgreeConsentsRequest = {
  consents: { type: ConsentType; version: string }[];
};

export type AgreeConsentsResponse = {
  hasAgreedTerms: boolean;
};

// PATCH /users/me
export type UpdateProfileRequest = {
  nickname: string;
};

export type UpdateProfileResponse = {
  user: AuthUser;
};

// DELETE /users/me → 204 (내용 없음)
