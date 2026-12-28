import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { detailReason, type AppError } from '@/lib/appError';
import type { VoteFormErrors } from '@/screens/vote/voteForm';

// 투표를 불러오지 못했을 때의 문구
export function getLoadErrorMessage(error: AppError): string {
  return error.kind === 'auth' ? ERROR_MESSAGES.sessionExpired : ERROR_MESSAGES.voteLoadFailed;
}

// 만들기 · 수정에서 서버가 입력을 거절한 이유 (예: 같은 선택지가 있어요). 칸에 보여 줄 게 없으면 null
export function getServerFormErrors(error: AppError): VoteFormErrors | null {
  const topic = detailReason(error, 'topic');
  const options = detailReason(error, 'options');
  return topic === null && options === null ? null : { topic, options };
}
