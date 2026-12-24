import type { AiChatMessage, OpenItem } from '@/mocks/aiMock';

// 추가 질문 카드에서 고르거나(optionIndex) 넘긴(null) 뒤의 AI 대화.
// 다음 안 정한 것을 묻고, 전부 골랐으면 '모두 정함'을 붙인다 (시안: 추가 질문 카드 → 모두 정함).
// 넘긴 것은 카드를 지워서 칩으로 돌아가게 한다. 넘긴 게 남아 있으면 '모두 정함'은 뜨지 않는다.
export const ALL_SET_TEXT =
  '좋아요! 이제 모두 정해졌어요. 아래 세 줄로 확정해서 채팅방에 공유할까요?';

export type Decision = { chip: string; label: string };

// 칩은 항목 이름이다. 끝의 물음표는 빼고 비교한다 (서버도 같은 기준으로 칩을 하나씩만 남긴다).
export function chipKey(chip: string): string {
  return chip.trim().replace(/[?？]$/, '');
}

export function decisionLine({ chip, label }: Decision): string {
  return `${chipKey(chip)} · ${label}`;
}

// 고른 답을 확정 세 줄에 남긴다. 같은 줄이 이미 있으면 그대로 둔다.
// 같은 항목에 전에 고른 답(previous)이 있으면 그 줄만 새 답으로 바꾼다.
// 글자가 비슷한 다른 항목의 줄은 건드리지 않도록, 앞부분이 아니라 줄 전체로 찾는다.
export function linesWithDecision(
  lines: string[],
  decision: Decision,
  previous?: Decision,
): string[] {
  const line = decisionLine(decision);
  const oldLine = previous ? decisionLine(previous) : null;
  if (lines.includes(line)) {
    return oldLine && oldLine !== line ? lines.filter((current) => current !== oldLine) : lines;
  }
  const index = oldLine ? lines.indexOf(oldLine) : -1;
  if (index === -1) return [...lines, line];
  return lines.map((current, lineIndex) => (lineIndex === index ? line : current));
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
