import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { toAppError } from '@/lib/appError';

// 화면에 보여 줄 데이터를 불러오지 못했을 때의 문구
export function toLoadErrorMessage(error: unknown): string {
  const { kind, code } = toAppError(error);
  if (code === 'ROOM_NOT_FOUND') {
    return ERROR_MESSAGES.roomNotFound;
  }
  switch (kind) {
    case 'network':
      return ERROR_MESSAGES.network;
    case 'auth':
      return ERROR_MESSAGES.sessionExpired;
    default:
      return ERROR_MESSAGES.server;
  }
}
