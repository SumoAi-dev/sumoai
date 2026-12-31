import {
  MIN_AUTO_ANALYZE_MESSAGES,
  countNewMessages,
  toAiRequestMessages,
  type AiChatLogMessage,
} from '@sumo-ai/shared';

type AiCallMark = {
  // 마지막으로 AI 결과를 받은 대화의 마지막 메시지 id. 여기서부터 새 메시지를 센다.
  lastMessageId?: string;
  // 마지막으로 시도한 대화의 마지막 메시지 id. 실패해도 새 메시지가 와야 다시 시도한다.
  attemptedMessageId?: string;
};

// 자동으로 AI 를 불러도 되는지. 추천 메시지와 자동 요약이 같이 쓴다.
export function shouldAutoCallAi(
  messages: AiChatLogMessage[],
  { lastMessageId, attemptedMessageId }: AiCallMark,
): boolean {
  const latestMessageId = toAiRequestMessages(messages).at(-1)?.id;
  if (latestMessageId === undefined || latestMessageId === attemptedMessageId) return false;
  return countNewMessages(messages, lastMessageId) >= MIN_AUTO_ANALYZE_MESSAGES;
}
