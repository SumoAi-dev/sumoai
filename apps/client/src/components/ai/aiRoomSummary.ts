import type { AiChatMessage, OpenItem } from '@/mocks/aiMock';
import { linesWithDecision } from '@/components/ai/decideOpenItem';

// 새 질문이 있을 때만 예전 확정 카드를 지운다. 질문이 없으면 그대로 둔다.
export function messagesAfterNewSummary(
  messages: AiChatMessage[],
  questionCount: number,
): AiChatMessage[] {
  if (questionCount < 1) return messages;
  return messages.filter((message) => message.kind !== 'confirm');
}

export function reapplyDecisions(
  lines: string[],
  decisions: { chip: string; label: string }[],
): string[] {
  return decisions.reduce(
    (next, decision) => linesWithDecision(next, decision.chip, decision.label),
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
