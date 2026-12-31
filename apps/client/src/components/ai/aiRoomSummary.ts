import type { AiChatMessage, OpenItem } from '@/mocks/aiMock';
import { linesWithDecision, type Decision } from '@/components/ai/decideOpenItem';

// 새 질문이 있을 때만 예전 확정 카드를 지운다. 질문이 없으면 그대로 둔다.
export function messagesAfterNewSummary(
  messages: AiChatMessage[],
  questionCount: number,
): AiChatMessage[] {
  if (questionCount < 1) return messages;
  return messages.filter((message) => message.kind !== 'confirm');
}

export type { Decision };

// 같은 항목(itemKey)에 다시 답하면 예전 답을 새 답으로 바꾼다. 칩 글자가 같아도 항목이 다르면 따로 둔다.
export function findDecision(decisions: Decision[], itemKey: string): Decision | undefined {
  return decisions.find((current) => current.itemKey === itemKey);
}

export function withDecision(decisions: Decision[], decision: Decision): Decision[] {
  return [...decisions.filter((current) => current.itemKey !== decision.itemKey), decision];
}

// 투표로 정해진 항목은 전에 고른 답을 버린다. 투표 결과를 따른다.
export function withoutVoted(decisions: Decision[], voteDecisions: Decision[]): Decision[] {
  return decisions.filter((decision) => !findDecision(voteDecisions, decision.itemKey));
}

export function reapplyDecisions(lines: string[], decisions: Decision[]): string[] {
  return decisions.reduce(
    (next, decision, index) =>
      linesWithDecision(next, decision, undefined, decisions.slice(0, index + 1)),
    lines,
  );
}

// 같은 questions 배열이면 이미 알린 정리본이다.
export function shouldAnnounceSummary(
  announced: OpenItem[] | null,
  questions: OpenItem[],
): boolean {
  return announced !== questions;
}
