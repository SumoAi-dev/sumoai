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

// 마감 이유. deadline: 마감 시간이 지남 · owner: 만든 사람이 마감 · all_voted: 방 멤버가 모두 투표함
export type VoteCloseReason = 'deadline' | 'owner' | 'all_voted';

export type VoteOptionInput = {
  title: string;
  // 없으면 빈 문자열
  description?: string;
};

// 28. 투표 만들기 POST /rooms/:roomId/votes
export type CreateVoteRequest = {
  // 만들기 화면을 열 때 앱이 정한 번호(UUID). 답을 못 받아 다시 보내도 투표가 하나만 생기게 한다.
  clientMessageId: string;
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

// 29. 투표 상세 조회 GET /votes/:voteId (28 · 30 · 31 과 지금 마감하기 POST /votes/:voteId/close 의 응답도 같은 모양)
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
  // 실제로 마감된 시각과 이유. 진행 중이면 null
  closedAt: string | null;
  closeReason: VoteCloseReason | null;
  // 탈퇴한 작성자는 null
  createdBy: VoteAuthor | null;
  createdAt: string;
  // 투표한 사람 수 (여러 개를 골라도 한 명). 0 보다 크면 수정 화면은 기존 칸을 잠근다.
  votedCount: number;
  // 지금 방에 있는 사람 수
  memberCount: number;
  // 내가 만들었고 진행 중일 때 true
  canEdit: boolean;
  // 내가 만들었고 진행 중일 때 true (지금 투표 마감하기)
  canClose: boolean;
  // 내가 만들었을 때 true
  canDelete: boolean;
  myOptionIds: string[];
  options: VoteOptionResult[];
  participants: VoteParticipant[];
};

// 투표가 마감될 때 채팅방에 올라오는 'vote_closed' 메시지의 내용 (messages.payload). id 는 DB 의 숫자 그대로다.
export type VoteClosedPayload = {
  voteId: number;
  // AI 질문에서 만든 투표면 그 항목 키. AI 요약이 어느 질문이 정해졌는지 찾을 때 쓴다.
  itemKey: string | null;
  isMultipleChoice: boolean;
  // 투표한 사람 수 (여러 개를 골라도 한 명)
  votedCount: number;
  // 마감될 때 방에 있던 사람 수
  memberCount: number;
  closeReason: VoteCloseReason;
  // 직접 마감한 사람. closeReason 이 owner 일 때만 있다.
  // 이름을 저장하면 탈퇴한 뒤에도 남으므로 id 만 두고, 이름은 보여 줄 때 찾는다.
  closedByUserId: number | null;
  // 가장 많이 받은 선택지. 동점이면 여러 개, 아무도 투표하지 않았으면 빈 목록
  winners: { optionId: number; title: string; voteCount: number }[];
};

// 마감된 투표를 삭제하면 'vote_closed' 메시지의 내용이 이것으로 바뀐다. 결과는 지우고 메시지 줄만 남긴다.
export type VoteDeletedPayload = {
  voteId: number;
  isDeleted: true;
};
