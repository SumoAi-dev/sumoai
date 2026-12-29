// client 와 api 가 같이 쓰는 HTTP 응답 타입.

export type HealthResponse = {
  ok: true;
  service: 'api';
  time: string;
};

// 실패 응답의 code. 앱은 message 가 아니라 code 로 분기한다. 이름은 「SumoAi API 명세서 초안」을 따른다.
// 명세에 아직 없는 것: GOOGLE_AUTH_NOT_CONFIGURED · AI_FAILED · USER_NOT_FOUND · OUTDATED_TERMS · INTERNAL_ERROR
export type ApiErrorCode =
  | 'VALIDATION_FAILED' // 400 입력 규칙 위반. details 에 칸별 이유
  | 'REQUIRED_TERMS_MISSING' // 400 필수 약관이 빠짐
  | 'GOOGLE_TOKEN_INVALID' // 401 구글 ID 토큰 확인 실패
  | 'LOGIN_FAILED' // 401 이메일 또는 비밀번호가 틀림
  | 'AUTH_REQUIRED' // 401 액세스 토큰 없음 · 만료 · 위조
  | 'REFRESH_TOKEN_INVALID' // 401 리프레시 토큰 없음 · 만료 · 폐기 → 다시 로그인
  | 'USER_NOT_FOUND' // 404 사용자 없음 (탈퇴 포함)
  | 'ROOM_NOT_FOUND' // 404 채팅방이 없거나 멤버가 아님
  | 'MESSAGE_NOT_FOUND' // 404 메시지 없음 (다른 방의 메시지일 때도)
  | 'REPORT_NOT_FOUND' // 404 신고 없음
  | 'FORBIDDEN' // 403 관리자가 아님
  | 'ACCOUNT_SUSPENDED' // 403 관리자가 일시 정지한 계정
  | 'REPORT_ALREADY_EXISTS' // 409 같은 대상을 이미 신고함
  | 'EMAIL_ALREADY_USED' // 409 이미 가입된 이메일
  | 'OUTDATED_TERMS' // 409 앱이 보여 준 약관 버전이 지금과 다름
  | 'NOT_ROOM_MEMBER' // 403 내가 속하지 않은 방의 데이터
  | 'NOT_FOUND' // 404 리소스 없음 (방 · 투표)
  | 'DEADLINE_IN_PAST' // 400 지금보다 미래가 아닌 마감 시각
  | 'INVALID_OPTION' // 400 이 투표에 없는 선택지
  | 'TOO_MANY_OPTIONS' // 400 하나만 고르는 투표인데 2개 이상
  | 'NOT_VOTE_CREATOR' // 403 투표를 만든 사람이 아님
  | 'VOTE_CLOSED' // 409 마감된 투표
  | 'OPTION_LOCKED' // 409 투표가 시작된 뒤 기존 선택지를 바꾸거나 뺌
  | 'VOTE_ALREADY_STARTED' // 409 투표가 시작된 뒤 주제 · 투표 방식을 바꾸거나 마감을 앞당김
  | 'VOTE_DELETED' // 410 삭제된 투표
  | 'TOO_MANY_ATTEMPTS' // 429 로그인을 여러 번 틀려 잠시 막힘
  | 'GOOGLE_AUTH_NOT_CONFIGURED' // 500 서버에 구글 클라이언트 ID 설정이 없음
  | 'AI_FAILED' // 502 AI 응답을 받지 못함
  | 'INTERNAL_ERROR'; // 500 그 밖의 서버 오류

// 입력 오류(VALIDATION_FAILED)일 때 어느 칸이 왜 틀렸는지.
// 예) { field: 'nickname', reason: '닉네임은 2~10자로 입력해 주세요' }
export type ApiErrorDetail = {
  field: string;
  reason: string;
};

// 실패 응답 모양 (4xx · 5xx)
export type ApiErrorResponse = {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: ApiErrorDetail[];
  };
};
