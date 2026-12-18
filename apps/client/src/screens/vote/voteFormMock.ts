// 투표 만들기 · 수정 화면 가짜 데이터. API 가 생기면
// 1) 아래 타입을 @sumo-ai/shared 의 요청 · 응답 타입으로 옮기고
// 2) app/vote/create.tsx · app/vote/edit/[voteId].tsx 에서 mock 대신 API 결과를 넘기면 된다.
// 화면은 props 로만 데이터를 받으므로 바꿀 필요가 없다.
import { VOTE_OPEN_MOCK } from '@/screens/vote/voteMock';

// ai: AI 가 채운 칸 (연파랑) · new: 새로 더한 빈 칸 (흰색) · locked: 이미 투표가 시작돼 못 바꾸는 칸 (회색)
export type VoteFieldTone = 'ai' | 'new' | 'locked';

export interface VoteFormOption {
  id: string;
  text: string;
  tone: VoteFieldTone;
}

export interface VoteCreateForm {
  roomName: string;
  topic: string;
  options: VoteFormOption[];
  isMultipleChoice: boolean;
  deadline: Date;
  // AI 안내 박스 문구
  aiNoticeTitle: string;
  aiNoticeDescription: string;
}

export interface VoteEditForm {
  topic: string;
  options: VoteFormOption[];
  isMultipleChoice: boolean;
  deadline: Date;
  votedCount: number;
}

// 시안 기준 "지금" 시각. 달력의 오늘, 빠른 선택 칩 계산에 쓴다. API 가 생기면 실제 현재 시각을 쓴다.
export const MOCK_NOW = new Date(2026, 11, 14, 16, 0);

export const MAX_OPTION_COUNT = 5;
export const MIN_OPTION_COUNT = 2;

export const VOTE_CREATE_FORM_MOCK: VoteCreateForm = {
  roomName: VOTE_OPEN_MOCK.roomName,
  topic: VOTE_OPEN_MOCK.topic,
  // 투표 페이지 mock 과 설명 문구가 달라서 (시안끼리 다름) 시안 문구를 그대로 쓴다.
  options: [
    { id: 'option-1', text: '1일차 금요일 · 평일이라 덜 붐벼요', tone: 'ai' },
    { id: 'option-2', text: '2일차 토요일 · 도착 다음 날', tone: 'ai' },
  ],
  isMultipleChoice: false,
  deadline: new Date(2026, 11, 14, 23, 0),
  aiNoticeTitle: 'AI가 채팅을 읽고 투표를 만들었어요',
  aiNoticeDescription:
    '민지 · 수환 메시지 5개에서 의견이 갈린 부분을 찾았어요. 내용은 고칠 수 있어요.',
};

export const VOTE_EDIT_FORM_MOCK: VoteEditForm = {
  topic: VOTE_OPEN_MOCK.topic,
  options: VOTE_CREATE_FORM_MOCK.options.map((option) => ({ ...option, tone: 'locked' })),
  isMultipleChoice: false,
  deadline: new Date(2026, 11, 14, 23, 0),
  votedCount: VOTE_OPEN_MOCK.participants.filter((participant) => participant.hasVoted).length,
};
