import type { VoteDetailResponse } from '@sumo-ai/shared';
import { formatDeadlineDate, isSameDay } from '@/screens/vote/deadlineFormat';

// 투표 상세의 글자 만들기. 서버는 마감 시각만 주고 문구는 앱이 만든다 (명세 29).

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function isVoteClosed(vote: Pick<VoteDetailResponse, 'status' | 'deadline'>, now: Date) {
  return vote.status === 'closed' || new Date(vote.deadline).getTime() <= now.getTime();
}

// 예) 오늘 23:00, 내일 00:00, 12월 31일 (목) 14:00
function formatDeadlineMoment(deadline: Date, now: Date): string {
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const hours = String(deadline.getHours()).padStart(2, '0');
  const minutes = String(deadline.getMinutes()).padStart(2, '0');
  const day = isSameDay(deadline, now)
    ? '오늘'
    : isSameDay(deadline, tomorrow)
      ? '내일'
      : formatDeadlineDate(deadline);
  return `${day} ${hours}:${minutes}`;
}

function formatRemaining(ms: number): string {
  if (ms >= DAY_MS) {
    return `${Math.floor(ms / DAY_MS)}일 남음`;
  }
  if (ms >= HOUR_MS) {
    return `${Math.floor(ms / HOUR_MS)}시간 남음`;
  }
  return `${Math.max(1, Math.floor(ms / MINUTE_MS))}분 남음`;
}

// 예) "오늘 23:00 마감 · 7시간 남음"
// 끝났으면 실제로 마감된 시각으로 "투표 종료 · 오늘 16:20", 모두 투표해 끝났으면 뒤에 "· 모두 투표"
export function getDeadlineLabel(
  vote: Pick<VoteDetailResponse, 'status' | 'deadline' | 'closedAt' | 'closeReason'>,
  now: Date,
): string {
  const deadline = new Date(vote.deadline);
  if (!isVoteClosed(vote, now)) {
    return `${formatDeadlineMoment(deadline, now)} 마감 · ${formatRemaining(deadline.getTime() - now.getTime())}`;
  }
  // 방금 마감 시각이 지나 아직 서버 값을 새로 받지 못했으면 closedAt 이 없다
  const closedAt = vote.closedAt === null ? deadline : new Date(vote.closedAt);
  const suffix = vote.closeReason === 'all_voted' ? ' · 모두 투표' : '';
  return `투표 종료 · ${formatDeadlineMoment(closedAt, now)}${suffix}`;
}

// 하루 안에 끝나면 마감 문구를 강조한다
export function isDeadlineSoon(deadline: Date, now: Date): boolean {
  return deadline.getTime() - now.getTime() < DAY_MS;
}

// 배지 옆 설명. AI 투표는 만든 이유, 직접 만든 투표는 만든 사람 (탈퇴했으면 비운다)
export function getSourceLabel(
  vote: Pick<VoteDetailResponse, 'isAiGenerated' | 'reason' | 'createdBy'>,
): string {
  if (vote.isAiGenerated) {
    return vote.reason ?? 'AI가 만든 투표';
  }
  return vote.createdBy ? `${vote.createdBy.name}님이 만든 투표` : '';
}
