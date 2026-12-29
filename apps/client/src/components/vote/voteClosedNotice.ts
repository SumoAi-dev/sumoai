import type { VoteClosedPayload } from '@sumo-ai/shared';
import { NOTICE_TITLE_MAX_LENGTH, VOTE_CLOSED_NOTICE } from '@/constants/voteClosedNotice';

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
const FINAL_CONSONANT_COUNT = 28;
const FINAL_RIEUL = 8;
// 읽었을 때 받침이 있어 '으로'가 붙는 숫자: 영 · 삼 · 육
const DIGITS_WITH_FINAL_CONSONANT = ['0', '3', '6'];

// 금요일 → 금요일로, 부산 → 부산으로. 받침이 없거나 ㄹ 받침이면 '로'
function withDirectionParticle(word: string): string {
  const lastChar = word.at(-1) ?? '';
  const code = lastChar.charCodeAt(0);
  if (code >= HANGUL_START && code <= HANGUL_END) {
    const finalConsonant = (code - HANGUL_START) % FINAL_CONSONANT_COUNT;
    return `${word}${finalConsonant === 0 || finalConsonant === FINAL_RIEUL ? '로' : '으로'}`;
  }
  return `${word}${DIGITS_WITH_FINAL_CONSONANT.includes(lastChar) ? '으로' : '로'}`;
}

function getReasonLabel(
  reason: VoteClosedPayload['closeReason'],
  closedByName: string | null,
): string {
  switch (reason) {
    case 'owner':
      return closedByName === null
        ? `${VOTE_CLOSED_NOTICE.withdrawnUser}가 마감했어요`
        : `${closedByName}님이 마감했어요`;
    case 'all_voted':
      return VOTE_CLOSED_NOTICE.allVoted;
    default:
      return VOTE_CLOSED_NOTICE.deadline;
  }
}

function getResultLabel({
  winners,
  isMultipleChoice,
}: Pick<VoteClosedPayload, 'winners' | 'isMultipleChoice'>): string {
  const [winner] = winners;
  if (!winner) {
    return VOTE_CLOSED_NOTICE.noVotes;
  }
  if (winners.length === 1) {
    return winner.title.length > NOTICE_TITLE_MAX_LENGTH
      ? VOTE_CLOSED_NOTICE.decided
      : `${withDirectionParticle(winner.title)} 정해졌어요`;
  }
  return winners.length === 2 && !isMultipleChoice
    ? VOTE_CLOSED_NOTICE.twoWayTie
    : `1위가 ${winners.length}개예요`;
}

// 채팅방의 투표 종료 알림 줄. 예) "재영님이 마감했어요 · 1일차 금요일로 정해졌어요"
// closedByName: payload.closedByUserId 의 닉네임. 탈퇴했으면 null
export function getVoteClosedNotice(
  payload: Pick<VoteClosedPayload, 'closeReason' | 'winners' | 'isMultipleChoice'>,
  closedByName: string | null,
): string {
  return `${getReasonLabel(payload.closeReason, closedByName)} · ${getResultLabel(payload)}`;
}
