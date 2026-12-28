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

const UNDECIDED = /미정(?:이에요|입니다|이다|예요)?/;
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

// 칩에서 항목을 가리키는 말만 남긴다. "저녁은 뭘로?" → ["저녁"]
function topicTokens(chip: string): string[] {
  return chipKey(chip)
    .split(/[\s·,/]+/)
    .map((token) => token.replace(/(으로|로|은|는|이|가|을|를|의|도|만)$/u, ''))
    .filter((token) => token.length >= 2 && !QUESTION_WORDS.has(token));
}

// ponytail: 칩 글자가 요약 줄에 들어 있는지로 짝을 짓는다. 요약이 다른 말로 쓰면 예전처럼 아래에 붙인다.
function foldableIndex(lines: string[], decision: Decision, previous?: Decision): number {
  const tokens = topicTokens(decision.chip);
  if (tokens.length === 0) return -1;
  const indexes = lines.flatMap((line, index) =>
    tokens.some((token) => line.includes(token)) ? [index] : [],
  );
  if (indexes.length !== 1) return -1;
  const index = indexes[0];
  if (index === undefined) return -1;
  const line = lines[index];
  if (line === undefined) return -1;
  // 이미 이 답이 적혀 있으면 같은 줄의 다른 미정을 덮지 않는다.
  if (!previous && line.includes(decision.label)) return -1;
  if (UNDECIDED.test(line)) return index;
  if (previous && line.includes(previous.label)) return index;
  return -1;
}

// 요약 줄에 이미 고른 답이 있으면 같은 내용을 아래에 또 붙이지 않는다.
function isAlreadyInSummary(lines: string[], decision: Decision): boolean {
  const tokens = topicTokens(decision.chip);
  if (tokens.length === 0) return false;
  const matches = lines.filter((line) => tokens.some((token) => line.includes(token)));
  if (matches.length !== 1) return false;
  const line = matches[0];
  return line !== undefined && line.includes(decision.label) && line !== decisionLine(decision);
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function topicLabel(decision: Decision) {
  return topicTokens(decision.chip).join(' ') || chipKey(decision.chip);
}

function isCombinedUndecided(line: string) {
  return UNDECIDED.test(line) && /[,，]|와 |과 /.test(line);
}

function removeTopicPhrase(line: string, topic: string) {
  if (!topic) return line;
  return line
    .replace(new RegExp(`${escapeRegExp(topic)}\\s*,\\s*`), '')
    .replace(new RegExp(`\\s*,\\s*${escapeRegExp(topic)}`), '')
    .replace(new RegExp(`${escapeRegExp(topic)}\\s*(와|과)\\s*`), '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function foldLine(line: string, decision: Decision, previous?: Decision): string {
  if (previous?.label && previous.label !== decision.label && line.includes(previous.label)) {
    return line.replace(previous.label, decision.label);
  }
  const topic = topicLabel(decision);
  const recorded = `${topic}는 ${decision.label}`;
  const paren = new RegExp(`[^,，]*\\([^)]*${escapeRegExp(decision.label)}[^)]*\\)`);
  if (paren.test(line)) {
    const next = line.replace(paren, recorded);
    return UNDECIDED.test(next) || next.includes(decision.label) ? next : `${next} · ${recorded}`;
  }
  if (isCombinedUndecided(line)) {
    const rest = removeTopicPhrase(line, topic);
    if (rest.includes(recorded)) return rest;
    return rest ? `${rest} · ${recorded}` : recorded;
  }
  if (UNDECIDED.test(line)) return line.replace(UNDECIDED, decision.label);
  return line;
}

function dropAppended(
  lines: string[],
  foldedIndex: number,
  decision: Decision,
  previous?: Decision,
): string[] {
  const drop = new Set(
    [decisionLine(decision), previous ? decisionLine(previous) : ''].filter(Boolean),
  );
  return lines.filter((line, index) => index === foldedIndex || !drop.has(line));
}

function foldIntoSummary(
  lines: string[],
  decision: Decision,
  previous?: Decision,
): string[] | null {
  const index = foldableIndex(lines, decision, previous);
  if (index === -1) return null;
  const mapped = lines.map((line, lineIndex) =>
    lineIndex === index ? foldLine(line, decision, previous) : line,
  );
  return dropAppended(mapped, index, decision, previous);
}

// 고른 답을 확정 줄에 남긴다. 같은 항목의 요약 줄이 있으면 그 줄을 고치고, 없으면 아래에 붙인다.
// 같은 줄이 이미 있으면 그대로 둔다.
// 같은 항목에 전에 고른 답(previous)이 있으면 그 줄만 새 답으로 바꾼다.
// 글자가 비슷한 다른 항목의 줄은 건드리지 않도록, 앞부분이 아니라 줄 전체로 찾는다.
// decisions 는 이 답을 넣은 뒤의 결정 목록이다. 칩 · 답이 같은 다른 항목이 있으면 같은 글자의 줄을
// 그 수만큼 따로 둔다. 그래야 하나를 바꿔도 다른 항목의 줄이 남는다.
export function linesWithDecision(
  lines: string[],
  decision: Decision,
  previous?: Decision,
  decisions: Decision[] = [decision],
): string[] {
  const folded = foldIntoSummary(lines, decision, previous);
  if (folded) return folded;
  if (isAlreadyInSummary(lines, decision)) return lines;

  const line = decisionLine(decision);
  const oldLine = previous ? decisionLine(previous) : null;
  const wanted = decisions.filter((current) => decisionLine(current) === line).length;
  const count = lines.filter((current) => current === line).length;
  if (count >= wanted) {
    return oldLine && oldLine !== line ? withoutFirst(lines, oldLine) : lines;
  }
  const index = oldLine && oldLine !== line ? lines.indexOf(oldLine) : -1;
  if (index === -1) return [...lines, line];
  return lines.map((current, lineIndex) => (lineIndex === index ? line : current));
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
