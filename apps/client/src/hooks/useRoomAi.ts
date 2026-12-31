import {
  AUTO_ANALYZE_COOLDOWN_MS,
  AUTO_ANALYZE_IDLE_MS,
  MIN_AUTO_ANALYZE_MESSAGES,
  aiChatWindowKey,
  aiDayKey,
  countAnalyzableMessages,
  keepAnalyzableMessages,
  toAiRequestMessages,
  type AiChatLogMessage,
  type AiDecision,
  type AiSummaryResponse,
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
  // 질문 카드에서 고른 답. 요약을 부르는 순간의 값을 읽는다.
  getDecisions?: () => AiDecision[];
  // 새 정리본이 도착했을 때 (자동 · 직접 요약 모두). questionCount 는 새 질문 개수, voteDecisions 는 투표로 정해진 답.
  onNewSummary?: (questionCount: number, voteDecisions: AiDecision[]) => void;
  initialSummary?: Summary;
  initialSummaryId?: string;
  initialAnalyzedCount?: number;
  initialAnalyzedKey?: string;
};

// 'ㅋㅋ' 같은 잡담만 늘 때는 키가 그대로라 새 대화로 보지 않는다.
export function analyzableWindowKey(messages: AiChatLogMessage[]): string {
  return aiChatWindowKey(keepAnalyzableMessages(messages));
}

// 한도에 걸린 날과 같은 날(UTC)이면 자동 요청을 멈춘다. 직접 요약은 막지 않는다.
export function isAutoPausedOn(pausedDay: string, now: number): boolean {
  return pausedDay !== '' && pausedDay === aiDayKey(now);
}

// 응답을 화면 정리본으로 바꿀지. 새 요약(ready)이면 늘 바꾼다.
// 건너뛴 응답이어도 마지막으로 반영한 것과 다른 정리본이면 바꾼다. 서버가 저장한 뒤 응답만 끊긴 경우,
// 또는 방에 다시 들어와 아직 받은 게 없는 경우다. 같은 정리본이면 직접 고친 줄을 덮지 않는다.
// 요약 문장 없이 질문만 있는 정리본도 있어서 lines 가 비었는지는 보지 않는다.
export function shouldReplaceSummary(
  result: AiSummaryResponse,
  appliedSummaryId: string | undefined,
): boolean {
  if (result.status === 'ready') return true;
  return result.summaryId !== undefined && result.summaryId !== appliedSummaryId;
}

const EMPTY_SUMMARY: Summary = { status: 'idle', lines: [], questions: [] };

// 방 하나의 정리본. 창을 열 때마다 다시 부르지 않고, 10개가 되거나 직접 요약할 때만 분석한다.
export function useRoomAi({
  roomId,
  roomTitle,
  chatLog,
  accessToken,
  getDecisions,
  onNewSummary,
  initialSummary,
  initialSummaryId,
  initialAnalyzedCount = 0,
  initialAnalyzedKey = '',
}: UseRoomAiParams) {
  const requestMessages = toAiRequestMessages(chatLog);
  const analyzableCount = countAnalyzableMessages(requestMessages);
  const windowKey = analyzableWindowKey(requestMessages);
  const [summary, setSummary] = useState<Summary>(initialSummary ?? EMPTY_SUMMARY);
  const [analyzedCount, setAnalyzedCount] = useState(initialAnalyzedCount);
  const [analyzedKey, setAnalyzedKey] = useState(initialAnalyzedKey);
  const [autoRetryAt, setAutoRetryAt] = useState(0);
  // 하루 한도에 걸린 날짜. 그날만 자동 요청을 멈추고, 날짜가 바뀌면 다시 자동으로 정리한다.
  const [autoPausedDay, setAutoPausedDay] = useState('');
  const isAnalyzingRef = useRef(false);
  // 마지막으로 화면에 반영한 정리본 id
  const appliedSummaryIdRef = useRef<string | undefined>(initialSummaryId);
  const [summaryId, setSummaryId] = useState(initialSummaryId);
  const summarizeRef = useRef<(trigger: AiSummaryTrigger) => Promise<unknown>>(
    async () => undefined,
  );

  const summarize = async (trigger: AiSummaryTrigger) => {
    if (requestMessages.length === 0 || isAnalyzingRef.current) return undefined;
    isAnalyzingRef.current = true;
    setSummary((current) => ({ ...current, status: 'analyzing' }));
    try {
      const result = await postAiSummary(
        {
          roomId,
          roomTitle,
          messages: requestMessages,
          trigger,
          decisions: getDecisions?.() ?? [],
        },
        accessToken,
      );
      setAnalyzedCount(result.analyzedCount);
      // 이미 받은 정리본의 건너뛴 응답은 직접 고친 줄을 덮지 않는다.
      // 못 받은 정리본이면 ready 와 똑같이 반영하고, 골라 둔 결정도 다시 붙인다.
      if (shouldReplaceSummary(result, appliedSummaryIdRef.current)) {
        appliedSummaryIdRef.current = result.summaryId;
        setSummaryId(result.summaryId);
        setSummary({ status: 'idle', lines: result.lines, questions: result.questions });
        onNewSummary?.(result.questions.length, result.voteDecisions ?? []);
      } else {
        setSummary((current) => ({ ...current, status: 'idle' }));
      }
      // 쿨다운 · 하루 한도는 아직 분석하지 않은 창이다. 쿨다운은 30초 뒤 다시, 하루 한도는 자동 요청만 멈춘다.
      if (result.skipReason === 'cooldown') {
        setAutoRetryAt(Date.now() + AUTO_ANALYZE_COOLDOWN_MS);
      } else if (result.skipReason === 'daily_limit') {
        setAutoPausedDay(aiDayKey(Date.now()));
      } else {
        setAnalyzedKey(windowKey);
      }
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
    if (isAutoPausedOn(autoPausedDay, Date.now())) return undefined;
    if (analyzableCount < MIN_AUTO_ANALYZE_MESSAGES) return undefined;
    if (analyzedKey === windowKey) return undefined;
    if (summary.status === 'analyzing' || summary.status === 'failed') return undefined;

    const isFirstAuto = analyzedCount < MIN_AUTO_ANALYZE_MESSAGES;
    const delay = Math.max(isFirstAuto ? 0 : AUTO_ANALYZE_IDLE_MS, autoRetryAt - Date.now());
    const timer = setTimeout(() => {
      void summarizeRef.current('auto');
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [
    analyzedCount,
    analyzedKey,
    analyzableCount,
    autoRetryAt,
    autoPausedDay,
    summary.status,
    windowKey,
  ]);

  const isAnalyzing = summary.status === 'analyzing';
  const hasNewChat = windowKey !== analyzedKey && analyzableCount > 0;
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
    analyzedKey,
    summaryId,
  };
}
