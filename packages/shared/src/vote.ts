// 투표 API 의 요청 · 응답 타입. 모양은 「SumoAi API 명세서 초안」 28~32번을 따른다.
// id 는 DB 의 숫자 id 를 문자열로 보낸다 (예: "12"). 시각은 ISO 8601 UTC 문자열이다.

// 입력 규칙 (명세의 제안값). 앱의 입력 칸 제한과 서버 검사가 같은 값을 쓴다.
export const VOTE_RULES = {
  topicMaxLength: 60,
  minOptionCount: 2,
  maxOptionCount: 5,
  optionTitleMaxLength: 30,
  optionDescriptionMaxLength: 60,
} as const;

// open: 진행 중 · closed: 마감 (마감 시각이 지나면 closed)
export type VoteStatus = 'open' | 'closed';

export type VoteOptionInput = {
  title: string;
  // 없으면 빈 문자열
  description?: string;
};

// 28. 투표 만들기 POST /rooms/:roomId/votes
export type CreateVoteRequest = {
  topic: string;
  options: VoteOptionInput[];
  isMultipleChoice: boolean;
  deadline: string;
  // AI 초안으로 만들었으면 true 와 그 이유
  isAiGenerated?: boolean;
  reason?: string | null;
  // AI 질문(정할 것) 카드의 「투표로 묻기」로 만들면 그 질문의 itemKey (AiQuestion.itemKey). 직접 만들면 비운다.
  // 투표가 마감되면 AI 요약이 이 키로 어느 질문이 정해졌는지 찾는다.
  itemKey?: string | null;
};

// 30. 투표하기 · 선택 바꾸기 PUT /votes/:voteId/ballot. 내 표를 이 목록으로 덮어쓴다.
export type CastBallotRequest = {
  optionIds: string[];
};

// 31. 투표 수정 PATCH /votes/:voteId. 바꿀 값만 보낸다.
// options 는 수정 후 전체 목록. 기존 선택지는 id 를 넣고, 새 선택지는 id 없이 보낸다.
// 한 명이라도 투표했으면 선택지 추가와 마감 연장만 된다 (시안 4).
export type UpdateVoteRequest = {
  topic?: string;
  options?: (VoteOptionInput & { id?: string })[];
  isMultipleChoice?: boolean;
  deadline?: string;
};

export type VoteAuthor = {
  userId: string;
  name: string;
};

export type VoteOptionResult = {
  id: string;
  title: string;
  description: string;
  voteCount: number;
};

export type VoteParticipant = {
  userId: string;
  name: string;
  hasVoted: boolean;
  isMe: boolean;
};

// 29. 투표 상세 조회 GET /votes/:voteId (28 · 30 · 31 의 응답도 같은 모양)
export type VoteDetailResponse = {
  id: string;
  roomId: string;
  roomTitle: string;
  topic: string;
  isAiGenerated: boolean;
  reason: string | null;
  // 어느 AI 질문에서 만든 투표인지 (없으면 null)
  itemKey: string | null;
  isMultipleChoice: boolean;
  deadline: string;
  status: VoteStatus;
  // 탈퇴한 작성자는 null
  createdBy: VoteAuthor | null;
  createdAt: string;
  // 투표한 사람 수 (여러 개를 골라도 한 명). 0 보다 크면 수정 화면은 기존 칸을 잠근다.
  votedCount: number;
  // 지금 방에 있는 사람 수
  memberCount: number;
  // 내가 만들었고 진행 중일 때 true
  canEdit: boolean;
  // 내가 만들었을 때 true
  canDelete: boolean;
  myOptionIds: string[];
  options: VoteOptionResult[];
  participants: VoteParticipant[];
};
