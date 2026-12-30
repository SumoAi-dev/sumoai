import type { ApiErrorDetail } from '@sumo-ai/shared';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { ApiError, NetworkError } from '@/lib/api';

// 서버 응답이나 네트워크 실패를 화면이 다루기 쉬운 종류로 바꾼다.
// 화면은 이 결과만 보고 토스트 · 배너 · 팝업 중 무엇을 띄울지 정한다.
export type AppErrorKind =
  | 'network' // 인터넷 끊김 · 시간 초과 (서버에 닿지 못함)
  | 'auth' // 401 · 토큰 만료 · 로그인 확인 실패
  | 'validation' // 400 · 입력 규칙 위반 (details 에 칸별 이유)
  | 'conflict' // 409 · 상태가 바뀜 (약관이 바뀜, 마감됨 등)
  | 'gone' // 410 · 삭제됨
  | 'forbidden' // 403 · 권한 없음
  | 'server'; // 5xx · 그 밖의 모든 오류

export interface AppError {
  kind: AppErrorKind;
  // 서버가 준 code (예: 'OUTDATED_TERMS')
  code?: string;
  details?: ApiErrorDetail[];
}

function kindOfStatus(status: number): AppErrorKind {
  switch (status) {
    case 400:
      return 'validation';
    case 401:
      return 'auth';
    case 403:
      return 'forbidden';
    case 409:
      return 'conflict';
    case 410:
      return 'gone';
    default:
      return 'server';
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof NetworkError) {
    return { kind: 'network' };
  }
  if (error instanceof ApiError) {
    return {
      kind: kindOfStatus(error.status),
      code: error.code ?? undefined,
      details: error.details,
    };
  }
  return { kind: 'server' };
}

// 입력 오류의 칸별 이유 중 field 에 해당하는 첫 문구. 없으면 null.
export function detailReason(error: AppError, field: string): string | null {
  return error.details?.find((detail) => detail.field === field)?.reason ?? null;
}

// 회원가입에서 이메일을 쓸 수 없을 때 이메일 칸 아래에 보여 줄 문구. 다른 오류면 null.
export function emailErrorMessage(error: AppError): string | null {
  switch (error.code) {
    case 'EMAIL_TAKEN':
      return ERROR_MESSAGES.emailTaken;
    case 'EMAIL_USED_BY_GOOGLE':
      return ERROR_MESSAGES.emailUsedByGoogle;
    default:
      return null;
  }
}
