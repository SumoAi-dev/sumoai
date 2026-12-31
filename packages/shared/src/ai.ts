import { keepAnalyzableMessages } from './chat-noise.ts';

// AI 사회자 요청 · 응답 타입. client 와 api 가 같이 쓴다.
// 모양은 DB RoomSummary.data (lines · questions) 와 맞춘다.

export type AiQuestionOption = { label: string; description: string };

// 아직 안 정한 것. chip 은 칩 글자, question 은 카드 질문, evidence 는 누가 뭐라고 했는지.
// itemKey 는 무엇을 정하는 항목인지 가리키는 키 (예: lodging-budget). chip 은 화면용이라 겹칠 수 있어
// 항목을 가를 때는 itemKey 를 쓴다. 다음 요약에서도 같은 항목이면 같은 키가 온다.
export type AiQuestion = {
  id: string;
  itemKey: string;
  chip: string;
  question: string;
  evidence: string;
  options: AiQuestionOption[];
  // 이 질문으로 투표했지만 아무도 투표하지 않고 끝났으면 true
  hasNoVotes?: boolean;
};

// 질문 카드에서 고른 답. itemKey 로 항목을 가른다. chip 은 화면에 보일 글자라 다른 항목과 겹칠 수 있다.
export type AiDecision = { itemKey: string; chip: string; label: string };

// itemKey 길이. 요약이 만든 키를 투표 만들기 API 가 그대로 받으므로 두 곳이 같은 값을 쓴다.
export const MAX_AI_ITEM_KEY_LENGTH = 100;

// AI 에게 넘기는 단체방 대화 한 줄
export type AiChatLogMessage = { author: string; text: string };

// 한 번에 넘기는 대화 양. 너무 길면 비용 · 시간이 커진다.
export const MAX_AI_CHAT_MESSAGES = 300;
export const MAX_AI_TEXT_LENGTH = 2000;

export function clipAiText(text: string): string {
  return text.trim().slice(0, MAX_AI_TEXT_LENGTH);
}

// 입력 제한을 넘긴 기존 로그와 300개를 넘긴 대화도 AI 요청에 맞게 자른다.
// 'ㅋㅋ' 같은 잡담을 먼저 빼고 300개를 센다. 그래야 잡담만 늘 때 의미 있는 메시지가 창에서 밀리지 않는다.
export function toAiRequestMessages(messages: AiChatLogMessage[]): AiChatLogMessage[] {
  const clipped = messages
    .map((message) => ({
      author: clipAiText(message.author),
      text: clipAiText(message.text),
    }))
    .filter((message) => message.author.length > 0 && message.text.length > 0);
  return keepAnalyzableMessages(clipped).slice(-MAX_AI_CHAT_MESSAGES);
}

export function aiChatWindowKey(messages: AiChatLogMessage[]): string {
  return toAiRequestMessages(messages)
    .map((message) => `${message.author}\0${message.text}`)
    .join('\n');
}

// 정리본 세 줄. 고른 답은 해당 줄에 반영하고, 짝이 없을 때만 뒤에 붙는다.
export const SUMMARY_LINE_COUNT = 3;
// 답변 요청에 넣는 정리본 줄 수 상한 (api 가 이보다 많으면 거절한다)
export const MAX_SUMMARY_LINES = 50;

// 답변 요청에 넣을 정리본. 고른 답이 쌓여 상한을 넘으면 정리본 세 줄은 두고 고른 답은 최근 것만 남긴다.
// 직접 고친 줄이 너무 길어도 요청이 거절되지 않게 줄마다 자른다 (화면의 원문은 그대로).
export function clipSummaryLines(lines: string[]): string[] {
  const kept =
    lines.length <= MAX_SUMMARY_LINES
      ? lines
      : [
          ...lines.slice(0, SUMMARY_LINE_COUNT),
          ...lines.slice(-(MAX_SUMMARY_LINES - SUMMARY_LINE_COUNT)),
        ];
  return kept.map((line) => line.slice(0, MAX_AI_TEXT_LENGTH));
}

// 자동 분석 하루 한도를 세는 날짜 (UTC). api 와 앱이 같은 날짜로 센다.
export function aiDayKey(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

export type AiSummaryTrigger = 'manual' | 'auto';

export type AiSummarySkipReason = 'empty' | 'too_few' | 'unchanged' | 'cooldown' | 'daily_limit';

export type AiSummaryRequest = {
  roomTitle: string;
  messages: AiChatLogMessage[];
  // 없으면 방 제목으로 방을 가른다. 정리본 · 한도는 방마다 따로 둔다.
  roomId?: string;
  // 없으면 직접 누른 요약으로 본다. 10개 미만에서도 요약할 수 있다.
  trigger?: AiSummaryTrigger;
  // 질문 카드에서 이미 고른 답. 정해진 것으로 보고 다시 묻지 않게 한다.
  decisions?: AiDecision[];
};

export type AiSummaryResponse = {
  lines: string[];
  questions: AiQuestion[];
  analyzedCount: number;
  status: 'ready' | 'skipped';
  skipReason?: AiSummarySkipReason;
  // 이 정리본의 id. 건너뛴 응답에는 서버에 저장된 정리본의 id 가 오고, 저장된 게 없으면 빠진다.
  // 앱은 마지막으로 반영한 id 와 비교해, 응답이 끊겨 못 받은 정리본인지 가린다.
  summaryId?: string;
  // 이 정리에 반영한 투표 결과. 같은 항목이면 내가 고른 답보다 이것을 따른다.
  voteDecisions?: AiDecision[];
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
