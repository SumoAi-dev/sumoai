import { MEMBER_JAEYOUNG, MEMBER_JIWOO, MEMBER_MINJI, MEMBER_SUHWAN } from '@/mocks/members';

// 투표 화면 가짜 데이터. API 가 생기면
// 1) 아래 타입을 @sumo-ai/shared 의 응답 타입으로 옮기고
// 2) app/vote/[voteId].tsx 에서 getVoteMock 대신 useVoteQuery(voteId) 결과를 넘기면 된다.
// 화면(VoteScreen)은 props 로 Vote 만 받으므로 바꿀 필요가 없다.

export type VoteStatus = 'open' | 'closed';

export interface VoteOption {
  id: string;
  title: string;
  description: string;
  // 지금까지 받은 표 수 (내 표 포함). 퍼센트와 1위는 화면에서 계산한다.
  voteCount: number;
}

export interface VoteParticipant {
  userId: string;
  name: string;
  hasVoted: boolean;
  isMe: boolean;
}

export interface Vote {
  id: string;
  roomName: string;
  topic: string;
  isAiGenerated: boolean;
  // 배지 옆 설명. 예) "반대 의견에서 만든 투표"
  sourceLabel: string;
  // 예) "1개만 선택"
  selectionLabel: string;
  status: VoteStatus;
  // 마감 문구는 지금 서버 시간 계산 없이 문자열로 둔다. API 가 마감 시각을 주면 화면에서 만든다.
  deadlineLabel: string;
  isDeadlineSoon: boolean;
  // 투표를 만든 사람만 수정 버튼을 본다.
  canEdit: boolean;
  // 내가 이미 고른 선택지. 아직 투표하지 않았으면 null
  myOptionId: string | null;
  options: VoteOption[];
  participants: VoteParticipant[];
}

const OPTIONS_BASE = [
  { id: 'option-1', title: '1일차 금요일', description: '평일이라 대기 시간이 짧아요' },
  { id: 'option-2', title: '2일차 토요일', description: '원래 계획 · 주말이라 붐빌 수 있어요' },
] as const;

function toParticipant(
  member: { id: string; name: string; isMe: boolean },
  hasVoted: boolean,
): VoteParticipant {
  return { userId: member.id, name: member.name, hasVoted, isMe: member.isMe };
}

// 진행 중 · 아직 투표 전 (민지 · 수환 참여, 재영(나) · 지우 대기)
export const VOTE_OPEN_MOCK: Vote = {
  id: 'open',
  roomName: '일본 여행 방',
  topic: '유니버설은 언제 갈까요?',
  isAiGenerated: true,
  sourceLabel: '반대 의견에서 만든 투표',
  selectionLabel: '1개만 선택',
  status: 'open',
  deadlineLabel: '오늘 23:00 마감 · 7시간 남음',
  isDeadlineSoon: true,
  canEdit: true,
  myOptionId: null,
  options: [
    { ...OPTIONS_BASE[0], voteCount: 1 },
    { ...OPTIONS_BASE[1], voteCount: 1 },
  ],
  participants: [
    toParticipant(MEMBER_MINJI, true),
    toParticipant(MEMBER_SUHWAN, true),
    toParticipant(MEMBER_JAEYOUNG, false),
    toParticipant(MEMBER_JIWOO, false),
  ],
};

// 종료 (4명 모두 참여, 1일차 금요일 3표로 1위)
export const VOTE_CLOSED_MOCK: Vote = {
  ...VOTE_OPEN_MOCK,
  id: 'closed',
  status: 'closed',
  deadlineLabel: '투표 종료 · 오늘 23:00',
  isDeadlineSoon: false,
  myOptionId: 'option-1',
  options: [
    { ...OPTIONS_BASE[0], voteCount: 3 },
    { ...OPTIONS_BASE[1], voteCount: 1 },
  ],
  participants: VOTE_OPEN_MOCK.participants.map((participant) => ({
    ...participant,
    hasVoted: true,
  })),
};

// 화면 확인용: /vote/closed 는 종료 화면, 그 밖의 주소는 진행 중 화면
export function getVoteMock(voteId: string): Vote {
  return voteId === VOTE_CLOSED_MOCK.id ? VOTE_CLOSED_MOCK : VOTE_OPEN_MOCK;
}
