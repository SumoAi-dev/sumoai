import type { AiChatMessage, OpenItem } from '@/mocks/aiMock';

// 추가 질문 카드에서 고르거나(optionIndex) 넘긴(null) 뒤의 AI 대화.
// 다음 안 정한 것을 묻고, 전부 골랐으면 '모두 정함'을 붙인다 (시안: 추가 질문 카드 → 모두 정함).
// 넘긴 것은 카드를 지워서 칩으로 돌아가게 한다. 넘긴 게 남아 있으면 '모두 정함'은 뜨지 않는다.
export const ALL_SET_TEXT =
  '좋아요! 이제 모두 정해졌어요. 아래 세 줄로 확정해서 채팅방에 공유할까요?';

// 고른 답을 확정 세 줄에 남긴다. 같은 "질문 · 답" 줄이 있으면 그대로 두고,
// 같은 질문의 예전 답 줄이 있으면 새 답으로 바꾼다.
export function linesWithDecision(lines: string[], chip: string, label: string): string[] {
  const prefix = `${chip.replace(/[?？]$/, '')} · `;
  const decisionLine = `${prefix}${label}`;
  if (lines.includes(decisionLine)) return lines;
  const index = lines.findIndex((line) => line.startsWith(prefix));
  if (index === -1) return [...lines, decisionLine];
  return lines.map((line, lineIndex) => (lineIndex === index ? decisionLine : line));
}

export function decideOpenItem(
  messages: AiChatMessage[],
  questions: OpenItem[],
  openItemId: string,
  optionIndex: number | null,
): AiChatMessage[] {
  const item = questions.find((candidate) => candidate.id === openItemId);
  let next = messages;
  const isAnswered = (id: string) => next.some((message) => message.id === `ans-${id}`);
  if (!item || isAnswered(openItemId)) return messages;

  const option = optionIndex === null ? undefined : item.options[optionIndex];
  if (optionIndex !== null && !option) return messages;

  next = option
    ? [
        ...messages,
        { id: `ans-${openItemId}`, kind: 'user', text: option.label },
        {
          id: `ack-${openItemId}`,
          kind: 'ai',
          text: `**${option.label}** 좋아요! 정한 걸로 적어 둘게요.`,
        },
      ]
    : [
        ...messages.filter((message) => message.id !== `q-${openItemId}`),
        {
          id: `skip-${openItemId}-${messages.length}`,
          kind: 'ai',
          text: '이건 나중에 다시 정해요.',
        },
      ];

  const remaining = questions.filter((candidate) => !isAnswered(candidate.id));
  if (remaining.length === 0)
    return [...next, { id: 'confirm', kind: 'confirm', text: ALL_SET_TEXT }];

  const asked = new Set(
    next.flatMap((message) => (message.kind === 'question' ? [message.openItemId] : [])),
  );
  // 아직 답을 기다리는 카드가 있으면 새로 묻지 않는다.
  if (remaining.some((candidate) => asked.has(candidate.id))) return next;
  const upcoming = remaining.find((candidate) => candidate.id !== openItemId);
  return upcoming
    ? [...next, { id: `q-${upcoming.id}`, kind: 'question', openItemId: upcoming.id }]
    : next;
}
