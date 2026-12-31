import { MESSAGE_PAGE_MAX_LIMIT, type AiChatLogMessage, type ChatMessage } from '@sumo-ai/shared';
import type { PendingMessage } from '@/hooks/useRoomChat';
import { countDaysBetween, formatCalendarDate } from '@/utils/formatRelativeTime';

// 채팅방 화면에 그리는 한 줄. 서버가 준 ChatMessage 를 이 모양으로 바꿔서 그린다.
export type ChatRoomMessage =
  | { id: string; type: 'member'; author: string; time: string; text: string }
  // status 가 없으면 서버에 저장된 메시지
  | { id: string; type: 'mine'; text: string; status?: 'sending' | 'failed' }
  | { id: string; type: 'aiStatus'; text: string }
  | { id: string; type: 'ai'; time: string; text: string; actionLabel: string }
  // 가운데 회색 글자: 날짜, 시스템 메시지
  | { id: string; type: 'notice'; text: string };

// 탈퇴해서 닉네임이 없는 사람
const UNKNOWN_AUTHOR = '알 수 없음';
const AI_ACTION_LABEL = 'AI 진행 상황 보기';

// 14:02
function formatClockTime(date: Date): string {
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

function formatDateLabel(date: Date, now: Date): string {
  const dayDiff = countDaysBetween(date, now);
  if (dayDiff <= 0) {
    return '오늘';
  }
  return dayDiff === 1 ? '어제' : formatCalendarDate(date, now);
}

// 투표 카드는 아직 그리지 못해서 제목만 글자로 보여 준다.
function toText(message: ChatMessage): string {
  const content = message.content ?? '';
  return message.type === 'vote' ? `[투표] ${content}` : content;
}

function toChatRoomMessage(message: ChatMessage, myUserId: string | null): ChatRoomMessage {
  const { id, sender, senderType } = message;
  const text = toText(message);
  const time = formatClockTime(new Date(message.createdAt));
  if (senderType === 'ai') {
    return { id, type: 'ai', time, text, actionLabel: AI_ACTION_LABEL };
  }
  if (senderType === 'system') {
    return { id, type: 'notice', text };
  }
  if (sender !== null && sender.id === myUserId) {
    return { id, type: 'mine', text };
  }
  return { id, type: 'member', author: sender?.nickname ?? UNKNOWN_AUTHOR, time, text };
}

type ChatRoomMessagesOptions = {
  myUserId: string | null;
  now: Date;
  // 더 오래된 메시지가 남아 있는지
  hasOlder: boolean;
};

// 서버가 준 순서(최신이 맨 앞) 그대로 바꾸고, 날짜가 바뀌는 곳에 날짜 줄을 넣는다.
// 화면은 목록을 뒤집어 그리므로, 날짜 줄은 그날 첫 메시지의 바로 뒤에 넣어야 그 위에 보인다.
export function toChatRoomMessages(
  messages: ChatMessage[],
  { myUserId, now, hasOlder }: ChatRoomMessagesOptions,
): ChatRoomMessage[] {
  return messages.flatMap((message, index) => {
    const row = toChatRoomMessage(message, myUserId);
    const date = new Date(message.createdAt);
    const older = messages.at(index + 1);
    // 아직 안 받은 메시지가 남았으면 맨 끝이 그날의 첫 메시지인지 알 수 없어서 날짜를 넣지 않는다.
    const isFirstOfDay = older
      ? countDaysBetween(new Date(older.createdAt), date) !== 0
      : !hasOlder;
    return isFirstOfDay
      ? [row, { id: `date-${message.id}`, type: 'notice', text: formatDateLabel(date, now) }]
      : [row];
  });
}

// 보내는 중이거나 보내지 못한 내 메시지. 서버가 저장했는데 답만 못 받았을 수도 있어서,
// 저장된 메시지에 같은 것이 있으면 뺀다. 빼지 않으면 같은 메시지가 두 번 보인다.
export function toPendingRows(
  pendingMessages: PendingMessage[],
  savedMessages: ChatMessage[],
): ChatRoomMessage[] {
  const savedIds = new Set(savedMessages.map((message) => message.clientMessageId));
  return pendingMessages
    .filter((pending) => !savedIds.has(pending.clientMessageId))
    .map(({ clientMessageId, content, status }) => ({
      id: clientMessageId,
      type: 'mine',
      text: content,
      status,
    }));
}

// AI 가 읽을 단체방 대화 (오래된 것부터). 내 메시지는 '나'로 하고, 날짜 · AI 진행 표시 줄은 뺀다.
export function toAiChatLog(messages: ChatRoomMessage[]): AiChatLogMessage[] {
  return messages.flatMap((message) => {
    if (message.type === 'member')
      return [{ id: message.id, author: message.author, text: message.text }];
    if (message.type === 'mine') return [{ id: message.id, author: '나', text: message.text }];
    if (message.type === 'ai') return [{ id: message.id, author: 'AI', text: message.text }];
    return [];
  });
}

// 저장된 메시지(최신이 맨 앞) 중 최근 것만 AI 에 넘긴다. 위로 올려 받은 옛날 대화는 넣지 않는다.
// ponytail: 잡담까지 세어 100개다. 안 정리한 메시지 뒤로 100개가 넘게 쌓이면 빠진다. 그때는 마지막 정리 뒤를 모두 조회한다.
export function toRecentAiChatLog(
  savedMessages: ChatMessage[],
  myUserId: string | null,
): AiChatLogMessage[] {
  const recent = savedMessages.slice(0, MESSAGE_PAGE_MAX_LIMIT);
  const rows = toChatRoomMessages(recent, { myUserId, now: new Date(0), hasOlder: true });
  return toAiChatLog(rows.toReversed());
}
