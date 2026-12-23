// AI 사회자 요청 · 응답 타입. client 와 api 가 같이 쓴다.
// 모양은 DB RoomSummary.data (lines · questions) 와 맞춘다.

export type AiQuestionOption = { label: string; description: string };

// 아직 안 정한 것. chip 은 칩 글자, question 은 카드 질문, evidence 는 누가 뭐라고 했는지.
export type AiQuestion = {
  id: string;
  chip: string;
  question: string;
  evidence: string;
  options: AiQuestionOption[];
};

// AI 에게 넘기는 단체방 대화 한 줄
export type AiChatLogMessage = { author: string; text: string };

export type AiSummaryTrigger = 'manual' | 'auto';

export type AiSummarySkipReason = 'empty' | 'too_few' | 'unchanged' | 'cooldown' | 'daily_limit';

export type AiSummaryRequest = {
  roomTitle: string;
  messages: AiChatLogMessage[];
  // 없으면 방 제목으로 방을 가른다. 정리본 · 한도는 방마다 따로 둔다.
  roomId?: string;
  // 없으면 직접 누른 요약으로 본다. 10개 미만에서도 요약할 수 있다.
  trigger?: AiSummaryTrigger;
};

export type AiSummaryResponse = {
  lines: string[];
  questions: AiQuestion[];
  analyzedCount: number;
  status: 'ready' | 'skipped';
  skipReason?: AiSummarySkipReason;
};

// 나만 보는 AI 대화 한 줄 (DB AiMessage 의 role 과 같다)
export type AiReplyTurn = { role: 'user' | 'ai'; text: string };

export type AiReplyRequest = {
  roomTitle: string;
  messages: AiChatLogMessage[];
  summaryLines: string[];
  history: AiReplyTurn[];
  text: string;
};

export type AiReplyResponse = { text: string };

// 채팅 입력칸 위에 띄우는 추천 메시지. 사용자가 단체방에 그대로 보낼 말이다.
// chip 은 칩에 보일 짧은 이름 (예: "교토 시장 추천 메뉴"), text 는 보낼 문장.
export type AiMessageSuggestion = { chip: string; text: string };

export type AiSuggestionsRequest = { roomTitle: string; messages: AiChatLogMessage[] };

export type AiSuggestionsResponse = { suggestions: AiMessageSuggestion[] };
