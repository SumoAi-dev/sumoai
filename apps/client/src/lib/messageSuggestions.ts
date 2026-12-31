import {
  toAiRequestMessages,
  type AiChatLogMessage,
  type AiMessageSuggestion,
} from '@sumo-ai/shared';
import { shouldAutoCallAi } from '@/lib/shouldAutoCallAi';

type RoomSuggestions = {
  suggestions: AiMessageSuggestion[];
  isLoading: boolean;
  lastMessageId?: string;
  attemptedMessageId?: string;
};

const EMPTY: RoomSuggestions = { suggestions: [], isLoading: false };

// 방을 나갔다 와도 전에 받은 추천을 보여 주고 다시 부르지 않게, 화면 밖에 둔다. 키는 사용자 + 방이다.
// ponytail: 앱 메모리만 쓴다. 앱을 다시 켜면 10개를 처음부터 센다. 줄이려면 기기에 저장한다.
const suggestionsByRoom = new Map<string, RoomSuggestions>();
const listeners = new Set<() => void>();

function save(key: string, value: RoomSuggestions) {
  suggestionsByRoom.set(key, value);
  listeners.forEach((listener) => listener());
}

export function suggestionsKey(userId: string | null, roomId: string): string {
  return `${userId ?? ''}\0${roomId}`;
}

export function getSuggestions(key: string): RoomSuggestions {
  return suggestionsByRoom.get(key) ?? EMPTY;
}

export function subscribeSuggestions(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function clearSuggestions() {
  suggestionsByRoom.clear();
  listeners.forEach((listener) => listener());
}

// 마지막 추천 뒤 새 메시지가 10개 쌓였을 때만 부른다. 실패하면 이전 추천과 기준점을 그대로 둔다.
export async function refreshSuggestions(
  key: string,
  chatLog: AiChatLogMessage[],
  request: (messages: AiChatLogMessage[]) => Promise<AiMessageSuggestion[]>,
): Promise<void> {
  const previous = getSuggestions(key);
  if (previous.isLoading || !shouldAutoCallAi(chatLog, previous)) return;
  const messages = toAiRequestMessages(chatLog);
  const latestMessageId = messages.at(-1)?.id;
  const attempted = { ...previous, attemptedMessageId: latestMessageId };
  save(key, { ...attempted, isLoading: true });
  try {
    const suggestions = await request(messages);
    save(key, { ...attempted, suggestions, lastMessageId: latestMessageId });
  } catch {
    save(key, attempted);
  }
}
