import type { AiChatLogMessage } from './ai.ts';

// 분석에 넣지 않을 짧은 반응. ㅇㅇ · 응 · ok 처럼 결정이 될 수 있는 말은 넣지 않는다.
const NOISE_WORDS = new Set([
  'lol',
  'lmao',
  'lmfao',
  'rofl',
  'kek',
  'omg',
  'hmm',
  '헐',
  '헉',
  '와우',
  '대박',
  '흑흑',
  '엉엉',
]);

// 👍 👌 ✅ 처럼 동의를 나타내는 이모지. 😂 만 있는 메시지는 분석에서 뺀다.
const AGREEMENT_EMOJI =
  /(?:\u{1F44D}|\u{1F44C}|\u{2705}|\u{2714}|\u{2611}|\u{1F646}|\u{1F4AF}|\u{1F197})(?:\u{1F3FB}|\u{1F3FC}|\u{1F3FD}|\u{1F3FE}|\u{1F3FF})?/gu;

const GUIDE_LINE = /^(?:AI가 .+ 기록하고 있어요|방금 대화를 정리하고 있어요)$/;

// 마지막 AI 호출 뒤 잡담을 뺀 새 메시지가 이만큼 쌓이면 자동으로 AI 를 부른다.
export const MIN_AUTO_ANALYZE_MESSAGES = 10;
// 요약에서 뽑는 미정 질문 수
export const MAX_SUMMARY_QUESTIONS = 5;
// 같은 방 자동 분석 사이 최소 간격
export const AUTO_ANALYZE_COOLDOWN_MS = 30_000;
// 방마다 하루 자동 분석 횟수
export const AUTO_ANALYZE_DAILY_LIMIT = 20;
// 새 메시지 뒤 채팅이 멈춘 다음에 다시 분석하기까지
export const AUTO_ANALYZE_IDLE_MS = 10_000;
// 1:1 답변에 넣는 최근 단체 대화 수
export const MAX_REPLY_CHAT_MESSAGES = 20;
// 10개 미만일 때 단체방 · AI 창에 보여 주는 요약 요청
export const SUMMARY_REQUEST_CHIP = '지금의 대화 요약해줘';

// ㅋㅋㅋ, ㅎㅎ, ㅜㅜ, ㅠㅠ, lol, 😂 처럼 결정에 쓸 내용이 없는 글.
// 👍 처럼 동의 이모지가 있는 글과, ㅇㅇ · 응 같은 동의 표현은 남긴다.
export function isNoiseChatText(text: string): boolean {
  if (isGuideChatText(text)) return true;
  // 👍 ㅋㅋ 처럼 동의 이모지가 있으면 ㅋㅋ 만 있어도 남긴다.
  if (containsAgreementEmoji(text)) return false;
  if (isEmojiOnly(text)) return true;

  const compact = compactChatText(text);
  if (!compact) return true;
  if (NOISE_WORDS.has(compact)) return true;
  // NFKC 가 호환 자모(ㅋ)를 첫가끝 자모(ᄏ)로 바꾸므로 둘 다 본다.
  if (/^[ㅋㅎᄏᄒ]+$/.test(compact)) return true;
  if (/^[ㅠㅜᅲᅮ]+$/.test(compact)) return true;
  if (/^[ㄷᄃ]{2,}$/.test(compact)) return true;
  if (/^(?:ha){2,}h?$/.test(compact)) return true;
  if (/^(?:he){2,}h?$/.test(compact)) return true;
  if (/^(?:hi){2,}h?$/.test(compact)) return true;
  if (/^h+m+$/.test(compact)) return true;
  return false;
}

export function keepAnalyzableMessages(messages: AiChatLogMessage[]): AiChatLogMessage[] {
  return messages.filter((message) => !isNoiseChatText(message.text));
}

export function countAnalyzableMessages(messages: AiChatLogMessage[]): number {
  return keepAnalyzableMessages(messages).length;
}

// lastMessageId 뒤에 온 새 메시지 수. 잡담은 빼고, 기준이 없으면 모두 새 메시지로 센다.
// 최근 300개만 보내서 개수의 차이로는 셀 수 없다. id 는 나중에 저장된 것일수록 크다.
export function countNewMessages(
  messages: AiChatLogMessage[],
  lastMessageId: string | undefined,
): number {
  const analyzable = keepAnalyzableMessages(messages);
  if (lastMessageId === undefined) return analyzable.length;
  return analyzable.filter((message) => Number(message.id) > Number(lastMessageId)).length;
}

export function hasEnoughToAutoAnalyze(messages: AiChatLogMessage[]): boolean {
  return countAnalyzableMessages(messages) >= MIN_AUTO_ANALYZE_MESSAGES;
}

export function isSummaryRequestText(text: string): boolean {
  const compact = text.trim().replace(/\s+/g, '');
  return (
    compact === SUMMARY_REQUEST_CHIP.replace(/\s+/g, '') ||
    compact === '요약' ||
    compact === '요약해줘' ||
    compact === '대화요약해줘'
  );
}

function isGuideChatText(text: string): boolean {
  return GUIDE_LINE.test(text.trim());
}

function containsAgreementEmoji(text: string): boolean {
  AGREEMENT_EMOJI.lastIndex = 0;
  return AGREEMENT_EMOJI.test(text);
}

function isEmojiOnly(text: string): boolean {
  const stripped = text.trim().replace(/[\s\p{P}]+/gu, '');
  if (!stripped) return false;
  const withoutEmoji = stripped
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\uFE0F/gu, '')
    .replace(/\u200D/gu, '')
    .replace(/\p{Emoji_Modifier}/gu, '');
  return withoutEmoji.length === 0;
}

function compactChatText(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}
