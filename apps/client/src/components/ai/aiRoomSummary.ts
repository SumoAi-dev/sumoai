import type { AiChatMessage, OpenItem } from '@/mocks/aiMock';
import { chipKey, linesWithDecision, type Decision } from '@/components/ai/decideOpenItem';

// 새 질문이 있을 때만 예전 확정 카드를 지운다. 질문이 없으면 그대로 둔다.
export function messagesAfterNewSummary(
  messages: AiChatMessage[],
  questionCount: number,
): AiChatMessage[] {
  if (questionCount < 1) return messages;
  return messages.filter((message) => message.kind !== 'confirm');
}

export type { Decision };

// 같은 질문에 다시 답하면 예전 답을 새 답으로 바꾼다.
export function findDecision(decisions: Decision[], chip: string): Decision | undefined {
  return decisions.find((current) => chipKey(current.chip) === chipKey(chip));
}

export function withDecision(decisions: Decision[], decision: Decision): Decision[] {
  return [
    ...decisions.filter((current) => chipKey(current.chip) !== chipKey(decision.chip)),
    decision,
  ];
}

export function reapplyDecisions(lines: string[], decisions: Decision[]): string[] {
  return decisions.reduce((next, decision) => linesWithDecision(next, decision), lines);
}

// 같은 questions 배열이면 이미 알린 정리본이다.
export function shouldAnnounceSummary(
  announced: OpenItem[] | null,
  questions: OpenItem[],
): boolean {
  return announced !== questions;
}
