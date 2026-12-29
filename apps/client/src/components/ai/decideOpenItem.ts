import type { AiDecision } from '@sumo-ai/shared';
import type { AiChatMessage, OpenItem } from '@/mocks/aiMock';

// 추가 질문 카드에서 고르거나(optionIndex) 넘긴(null) 뒤의 AI 대화.
// 다음 안 정한 것을 묻고, 전부 골랐으면 '모두 정함'을 붙인다 (시안: 추가 질문 카드 → 모두 정함).
// 넘긴 것은 카드를 지워서 칩으로 돌아가게 한다. 넘긴 게 남아 있으면 '모두 정함'은 뜨지 않는다.
export const ALL_SET_TEXT =
  '좋아요! 이제 모두 정해졌어요. 아래 세 줄로 확정해서 채팅방에 공유할까요?';

// itemKey 로 항목을 가른다. chip 은 결정 줄에 보일 글자일 뿐이라 다른 항목과 겹칠 수 있다.
export type Decision = AiDecision;

// 결정 줄에 쓸 칩 글자. 끝의 물음표는 뺀다.
export function chipKey(chip: string): string {
  return chip.trim().replace(/[?？]$/, '');
}

export function decisionLine({ chip, label }: Decision): string {
  return `${chipKey(chip)} · ${label}`;
}

const UNDECIDED = /^미정(?:이에요|입니다|이다|예요)?[.!]?$/;
// "고기로 정함"처럼 답 뒤에 붙어도 뜻이 그대로인 말
const SETTLED_TAIL = /^(?:으로|로)?\s*(?:정함|정했어요|결정|확정)?[.!]?$/;
const QUESTION_WORDS = new Set([
  '뭘로',
  '뭐로',
  '무엇을',
  '어디로',
  '얼마로',
  '언제',
  '어떻게',
  '할까요',
  '인가요',
  '넣을까요',
  '정할까요',
  '갈까요',
]);

// 칩에서 항목 이름만 남긴다. "저녁은 뭘로?" → "저녁"
function topicOf(chip: string): string {
  return chipKey(chip)
    .split(/[\s·,/]+/)
    .map((token) => token.replace(/(으로|로|은|는|이|가|을|를|의|도|만)$/u, ''))
    .filter((token) => token.length >= 2 && !QUESTION_WORDS.has(token))
    .join(' ');
}

// "저녁: 미정" → { prefix: "저녁: ", value: "미정" }. 구절이 이 항목 이름으로 시작하지 않으면 null.
function parseClause(clause: string, topic: string): { prefix: string; value: string } | null {
  if (!topic || !clause.startsWith(topic)) return null;
  const rest = clause.slice(topic.length);
  const separator = /^(?:은|는|이|가)?\s*[:：]?\s*/u.exec(rest)?.[0] ?? '';
  return { prefix: topic + separator, value: rest.slice(separator.length).trim() };
}

function isSettledAs(value: string | undefined, label: string): boolean {
  return (
    value !== undefined && value.startsWith(label) && SETTLED_TAIL.test(value.slice(label.length))
  );
}

// 한 줄을 " / " 로 나눈 구절. 짝수 칸이 구절, 홀수 칸이 구분자다.
// 괄호가 있으면 후보("저녁(고기/회)")일 수 있어서 나누지 않고 건드리지도 않는다.
function splitClauses(line: string): string[] {
  return /[()（）]/.test(line) ? [] : line.split(/(\s*\/\s*)/);
}

// change 가 처음으로 값을 돌려준 구절 하나만 바꾼다. 바꿀 구절이 없으면 null.
function replaceClause(
  lines: string[],
  change: (clause: string) => string | null,
): string[] | null {
  for (const [lineIndex, line] of lines.entries()) {
    const parts = splitClauses(line);
    for (const [partIndex, part] of parts.entries()) {
      const changed = partIndex % 2 === 0 ? change(part) : null;
      if (changed !== null) {
        const nextLine = parts
          .map((current, index) => (index === partIndex ? changed : current))
          .join('');
        return lines.map((current, index) => (index === lineIndex ? nextLine : current));
      }
    }
  }
  return null;
}

// "숙소와 저녁은 미정"에서 저녁만 뺀다 → "숙소: 미정". 이름이 정확히 같은 항목이 없으면 null.
function withoutUndecidedTopic(clause: string, topic: string): string | null {
  const names =
    /^([^:：]+?)(?:은|는|이|가)?\s*[:：]?\s*미정(?:이에요|입니다|이다|예요)?[.!]?$/u.exec(
      clause,
    )?.[1];
  if (!topic || names === undefined) return null;
  // 짝수 칸이 항목 이름, 홀수 칸이 구분자다.
  const parts = names.split(/(\s*[,，·]\s*|(?:와|과)\s+)/u);
  const index = parts.findIndex((part, partIndex) => partIndex % 2 === 0 && part.trim() === topic);
  if (index === -1 || parts.length === 1) return null;
  parts.splice(Math.max(0, index - 1), 2);
  return `${parts.join('')}: 미정`;
}

// 고른 답을 확정 줄에 남긴다. "저녁: 미정"처럼 이 항목이라는 게 분명한 구절만 고치고,
// 조금이라도 애매하면 요약 글은 두고 아래에 결정 줄을 붙인다. 비슷한 다른 항목을 덮어쓰지 않기 위해서다.
// 같은 항목에 전에 고른 답(previous)이 있으면 그 답만 새 답으로 바꾼다.
// decisions 는 이 답을 넣은 뒤의 결정 목록이다. 이름 · 답이 같은 다른 항목이 있으면 그 수만큼 따로 둔다.
// 그래야 하나를 바꿔도 다른 항목의 답이 남는다.
export function linesWithDecision(
  lines: string[],
  decision: Decision,
  previous?: Decision,
  decisions: Decision[] = [decision],
): string[] {
  const { label } = decision;
  const topic = topicOf(decision.chip);
  const line = decisionLine(decision);
  const oldLine = previous && previous.label !== label ? decisionLine(previous) : null;

  const sameAnswers = decisions.filter(
    (current) =>
      decisionLine(current) === line ||
      (topic !== '' && current.label === label && topicOf(current.chip) === topic),
  );
  const answerLines = new Set(sameAnswers.map(decisionLine));
  const count =
    lines.filter((current) => answerLines.has(current)).length +
    lines
      .flatMap(splitClauses)
      .filter((clause) => isSettledAs(parseClause(clause, topic)?.value, label)).length;
  if (count >= sameAnswers.length) return oldLine ? withoutFirst(lines, oldLine) : lines;

  if (oldLine && lines.includes(oldLine)) {
    const index = lines.indexOf(oldLine);
    return lines.map((current, lineIndex) => (lineIndex === index ? line : current));
  }

  const replaced =
    (previous &&
      replaceClause(lines, (clause) => {
        const parsed = parseClause(clause, topic);
        return isSettledAs(parsed?.value, previous.label) ? `${parsed?.prefix}${label}` : null;
      })) ??
    replaceClause(lines, (clause) => {
      const parsed = parseClause(clause, topic);
      return parsed && UNDECIDED.test(parsed.value) ? `${parsed.prefix}${label}` : null;
    });
  if (replaced) return replaced;

  return [
    ...(replaceClause(lines, (clause) => withoutUndecidedTopic(clause, topic)) ?? lines),
    line,
  ];
}

function withoutFirst(lines: string[], target: string): string[] {
  const index = lines.indexOf(target);
  return index === -1 ? lines : lines.filter((_, lineIndex) => lineIndex !== index);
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
