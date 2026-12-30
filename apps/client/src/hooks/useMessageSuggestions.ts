import {
  aiChatWindowKey,
  countAnalyzableMessages,
  keepAnalyzableMessages,
  toAiRequestMessages,
  type AiChatLogMessage,
  type AiMessageSuggestion,
} from '@sumo-ai/shared';
import { useEffect, useRef, useState } from 'react';
import { postAiSuggestions } from '@/lib/api';

// 새 메시지가 이어서 올라올 때 매번 부르지 않도록 잠깐 기다렸다가 부른다.
const DEBOUNCE_MS = 1500;

type UseMessageSuggestionsParams = {
  roomTitle: string;
  chatLog: AiChatLogMessage[];
  accessToken?: string | null;
};

// 입력칸 위 추천 메시지. 방에 들어올 때와 의미 있는 메시지가 늘 때마다 다시 받는다.
// 실패하면 이전 추천을 그대로 둔다.
export function useMessageSuggestions({
  roomTitle,
  chatLog,
  accessToken,
}: UseMessageSuggestionsParams) {
  // 'ㅋㅋ' 같은 잡담만 늘 때는 키가 그대로라 다시 부르지 않는다.
  const windowKey = aiChatWindowKey(keepAnalyzableMessages(chatLog));
  const [suggestions, setSuggestions] = useState<AiMessageSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  // 대화 배열이 바뀔 때마다가 아니라 의미 있는 메시지 수가 바뀔 때만 다시 부르려고 ref 로 든다.
  const chatLogRef = useRef(chatLog);

  useEffect(() => {
    chatLogRef.current = chatLog;
  });

  useEffect(() => {
    const requestMessages = toAiRequestMessages(chatLogRef.current);
    if (windowKey === '' || countAnalyzableMessages(requestMessages) === 0) return undefined;
    let isStale = false;
    const load = async () => {
      setIsLoading(true);
      try {
        const result = await postAiSuggestions(
          { roomTitle, messages: requestMessages },
          accessToken,
        );
        if (!isStale) setSuggestions(result.suggestions);
      } catch {
        // 실패하면 이전 추천을 그대로 둔다.
      } finally {
        if (!isStale) setIsLoading(false);
      }
    };
    const timer = setTimeout(() => void load(), DEBOUNCE_MS);
    return () => {
      isStale = true;
      clearTimeout(timer);
    };
  }, [accessToken, roomTitle, windowKey]);

  return { suggestions, isLoading };
}
