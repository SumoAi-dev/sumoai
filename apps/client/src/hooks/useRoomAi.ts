import {
  AUTO_ANALYZE_IDLE_MS,
  MIN_AUTO_ANALYZE_MESSAGES,
  countAnalyzableMessages,
  hasEnoughToAutoAnalyze,
  type AiChatLogMessage,
  type AiSummaryTrigger,
} from '@sumo-ai/shared';
import { useEffect, useRef, useState } from 'react';
import { postAiSummary } from '@/lib/api';
import type { Summary } from '@/mocks/aiMock';

type UseRoomAiParams = {
  roomId: string;
  roomTitle: string;
  chatLog: AiChatLogMessage[];
  accessToken?: string | null;
};

const EMPTY_SUMMARY: Summary = { status: 'idle', lines: [], questions: [] };

// 방 하나의 정리본. 창을 열 때마다 다시 부르지 않고, 10개가 되거나 직접 요약할 때만 분석한다.
export function useRoomAi({ roomId, roomTitle, chatLog, accessToken }: UseRoomAiParams) {
  const analyzableCount = countAnalyzableMessages(chatLog);
  const [summary, setSummary] = useState<Summary>(EMPTY_SUMMARY);
  const [analyzedCount, setAnalyzedCount] = useState(0);
  const isAnalyzingRef = useRef(false);
  const summarizeRef = useRef<(trigger: AiSummaryTrigger) => Promise<unknown>>(
    async () => undefined,
  );

  const summarize = async (trigger: AiSummaryTrigger) => {
    if (chatLog.length === 0 || isAnalyzingRef.current) return undefined;
    isAnalyzingRef.current = true;
    setSummary((current) => ({ ...current, status: 'analyzing' }));
    try {
      const result = await postAiSummary(
        {
          roomId,
          roomTitle,
          messages: chatLog,
          trigger,
        },
        accessToken,
      );
      setSummary({ status: 'idle', lines: result.lines, questions: result.questions });
      setAnalyzedCount(result.analyzedCount);
      return result;
    } catch {
      setSummary((current) => ({ ...current, status: 'failed' }));
      return undefined;
    } finally {
      isAnalyzingRef.current = false;
    }
  };

  useEffect(() => {
    summarizeRef.current = summarize;
  });

  useEffect(() => {
    if (!hasEnoughToAutoAnalyze(chatLog)) return undefined;
    if (analyzedCount >= analyzableCount) return undefined;
    if (summary.status === 'analyzing' || summary.status === 'failed') return undefined;

    const isFirstAuto = analyzedCount < MIN_AUTO_ANALYZE_MESSAGES;
    const delay = isFirstAuto ? 0 : AUTO_ANALYZE_IDLE_MS;
    const timer = setTimeout(() => {
      void summarizeRef.current('auto');
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [analyzedCount, analyzableCount, chatLog, summary.status]);

  const isAnalyzing = summary.status === 'analyzing';
  const hasNewChat = analyzableCount > analyzedCount;
  const canSummarize = analyzableCount > 0 && !isAnalyzing;

  return {
    summary,
    analyzableCount,
    analyzedCount,
    isAnalyzing,
    hasNewChat,
    canSummarize,
    summarize,
    setSummary,
  };
}
