import { toAiRequestMessages, type AiChatLogMessage } from '@sumo-ai/shared';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { postAiSuggestions } from '@/lib/api';
import {
  getSuggestions,
  refreshSuggestions,
  subscribeSuggestions,
  suggestionsKey,
} from '@/lib/messageSuggestions';

// 새 메시지가 이어서 올라올 때 잠깐 기다렸다가 최신 대화로 부른다.
const DEBOUNCE_MS = 1500;

type UseMessageSuggestionsParams = {
  userId: string | null;
  roomId: string;
  roomTitle: string;
  chatLog: AiChatLogMessage[];
  accessToken?: string | null;
};

// 입력칸 위 추천 메시지. 마지막 추천 뒤 잡담을 뺀 새 메시지가 10개 쌓일 때마다 다시 받는다.
export function useMessageSuggestions({
  userId,
  roomId,
  roomTitle,
  chatLog,
  accessToken,
}: UseMessageSuggestionsParams) {
  const key = suggestionsKey(userId, roomId);
  const { suggestions, isLoading } = useSyncExternalStore(subscribeSuggestions, () =>
    getSuggestions(key),
  );
  // 'ㅋㅋ' 같은 잡담만 늘 때는 그대로다.
  const latestMessageId = toAiRequestMessages(chatLog).at(-1)?.id;
  // 대화 배열이 바뀔 때마다가 아니라 의미 있는 메시지가 올 때만 확인하려고 ref 로 든다.
  const chatLogRef = useRef(chatLog);

  useEffect(() => {
    chatLogRef.current = chatLog;
  });

  useEffect(() => {
    if (latestMessageId === undefined || isLoading) return undefined;
    const timer = setTimeout(() => {
      void refreshSuggestions(key, chatLogRef.current, async (messages) => {
        const result = await postAiSuggestions({ roomTitle, messages }, accessToken);
        return result.suggestions;
      });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [accessToken, isLoading, key, latestMessageId, roomTitle]);

  return { suggestions, isLoading };
}
