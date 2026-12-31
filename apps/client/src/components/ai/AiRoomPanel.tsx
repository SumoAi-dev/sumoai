import {
  clipSummaryLines,
  isSummaryRequestText,
  toAiRequestMessages,
  type AiChatLogMessage,
  type AiReplyTurn,
  type ReportReason,
  type ReportSnapshotLine,
} from '@sumo-ai/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import AiChat from '@/components/ai/AiChat';
import AiPanel from '@/components/ai/AiPanel';
import AiShareDialog from '@/components/ai/AiShareDialog';
import {
  messagesAfterNewSummary,
  findDecision,
  reapplyDecisions,
  withDecision,
  withoutVoted,
  type Decision,
  shouldAnnounceSummary,
} from '@/components/ai/aiRoomSummary';
import { decideOpenItem, linesWithDecision } from '@/components/ai/decideOpenItem';
import ReportDialog from '@/components/chat-room/ReportDialog';
import { useRoomAi } from '@/hooks/useRoomAi';
import { postAiReply, postReport } from '@/lib/api';
import { toAppError } from '@/lib/appError';
import { loadAiRoomSession, saveAiRoomSession } from '@/lib/roomSession';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import { SAMPLE_AI_CHAT_LOG, type AiChatMessage, type OpenItem } from '@/mocks/aiMock';

interface AiRoomPanelProps {
  roomId?: string;
  roomName: string;
  memberCount: number;
  // AI 가 읽을 단체방 대화. 바뀔 때마다 같은 배열을 넘긴다. 없으면 예시 대화.
  chatLog?: AiChatLogMessage[];
  onClose: () => void;
  // 질문 카드의 「투표로 묻기」. 그 질문으로 투표 초안을 채울 수 있게 질문을 넘긴다.
  onAskVote: (item: OpenItem) => void;
  // 있으면 공유 창의 보내기가 채팅방에 글을 올린다. 없으면 창만 닫는다.
  onShareToRoom?: (text: string) => void;
}

const SUMMARY_THINKING_ID = 'thinking-summary';
const REPLY_FAILED_TEXT = '답을 가져오지 못했어요. 잠시 뒤 다시 보내 주세요.';
// api 가 받는 지난 대화 수 (ai.controller 의 history 최대값)
const MAX_HISTORY = 50;

const withoutSummaryThinking = (messages: AiChatMessage[]) =>
  messages.filter((message) => message.id !== SUMMARY_THINKING_ID);

function aiReportLine(message: AiChatMessage): ReportSnapshotLine | null {
  if (message.kind === 'user') {
    return { author: '나', content: message.text };
  }
  if (message.kind === 'ai' || message.kind === 'confirm') {
    return { author: 'AI', content: message.text };
  }
  return null;
}

function aiReportLines(messages: AiChatMessage[]) {
  return messages.map(aiReportLine).filter((line): line is ReportSnapshotLine => line !== null);
}

function greeting(questionCount: number) {
  return questionCount > 0
    ? `대화를 정리했어요. 아직 정하지 않은 게 **${questionCount}개** 있어요. 아래에서 하나씩 골라 볼까요?`
    : '대화를 정리했어요. 지금은 더 정할 게 없어요.';
}

function sessionKey(roomId: string | undefined, roomName: string) {
  return roomId ?? roomName;
}

// 채팅방 위에 올리는 AI 창. 저장된 정리본을 보여 주고, 요약 버튼 · 입력으로 다시 정리한다.
function AiRoomPanel({
  roomId,
  roomName,
  memberCount,
  chatLog = SAMPLE_AI_CHAT_LOG,
  onClose,
  onAskVote,
  onShareToRoom,
}: AiRoomPanelProps) {
  const saved = loadAiRoomSession(sessionKey(roomId, roomName));
  const restoredSummary =
    saved?.summary.status === 'analyzing'
      ? { ...saved.summary, status: 'idle' as const }
      : saved?.summary;
  const [messages, setMessages] = useState<AiChatMessage[]>(
    (saved?.messages ?? []).filter((message) => message.kind !== 'thinking'),
  );
  const [shareText, setShareText] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ id: string; text: string } | null>(null);
  const [isReporting, setIsReporting] = useState(false);
  const { showToast } = useToast();
  // 신고 대상을 말풍선 id 로 구분한다. 앱을 다시 켜도 예전 답변과 겹치지 않게 시각부터 센다.
  const [firstId] = useState(() => saved?.nextId ?? Date.now());
  const nextId = useRef(firstId);
  const announcedQuestions = useRef<OpenItem[] | null>(saved?.announcedQuestions ?? null);
  const decisions = useRef<Decision[]>(saved?.decisions ?? []);
  const { accessToken } = useAuth();
  const roomAi = useRoomAi({
    roomId: roomId ?? roomName,
    roomTitle: roomName || '채팅방',
    chatLog,
    accessToken,
    getDecisions: () => decisions.current,
    initialSummary: restoredSummary,
    initialSummaryId: saved?.summaryId,
    initialAnalyzedCount: saved?.analyzedCount,
    initialAnalyzedKey: saved?.analyzedKey,
    // 새 질문이 있을 때만 예전 확정 카드를 지우고, 앞에서 고른 답 · 투표 결과는 항상 다시 반영한다.
    onNewSummary: (questionCount, voteDecisions) => {
      setMessages((current) => messagesAfterNewSummary(current, questionCount));
      decisions.current = withoutVoted(decisions.current, voteDecisions);
      const settled = [...decisions.current, ...voteDecisions];
      if (settled.length === 0) return;
      roomAi.setSummary((current) => ({
        ...current,
        lines: reapplyDecisions(current.lines, settled),
      }));
    },
  });
  const hasChat = chatLog.length > 0;
  const roomSessionId = sessionKey(roomId, roomName);

  useEffect(() => {
    saveAiRoomSession(roomSessionId, {
      messages: withoutSummaryThinking(messages).filter((message) => message.kind !== 'thinking'),
      decisions: decisions.current,
      summary:
        roomAi.summary.status === 'analyzing'
          ? { ...roomAi.summary, status: 'idle' }
          : roomAi.summary,
      summaryId: roomAi.summaryId,
      analyzedCount: roomAi.analyzedCount,
      analyzedKey: roomAi.analyzedKey,
      announcedQuestions: announcedQuestions.current,
      nextId: nextId.current,
    });
  }, [
    messages,
    roomAi.analyzedCount,
    roomAi.analyzedKey,
    roomAi.summary,
    roomAi.summaryId,
    roomSessionId,
  ]);

  const handleReportConfirm = async (reason: ReportReason) => {
    if (!reportTarget || !accessToken || isReporting) {
      return;
    }
    setIsReporting(true);
    try {
      const index = messages.findIndex((message) => message.id === reportTarget.id);
      await postReport(accessToken, {
        targetType: 'ai_message',
        reason,
        roomId: roomId ?? '',
        clientTargetId: reportTarget.id,
        content: reportTarget.text,
        before: index < 0 ? [] : aiReportLines(messages.slice(Math.max(0, index - 3), index)),
        after: index < 0 ? [] : aiReportLines(messages.slice(index + 1, index + 4)),
      });
      // 기다리는 사이 다른 메시지의 신고 창을 열었으면 그 창은 닫지 않는다.
      setReportTarget((current) => (current?.id === reportTarget.id ? null : current));
      showToast('신고를 접수했어요');
    } catch (error) {
      const appError = toAppError(error);
      showToast(
        appError.code === 'REPORT_ALREADY_EXISTS'
          ? '이미 신고한 메시지예요'
          : '신고하지 못했어요. 다시 시도해 주세요.',
      );
    } finally {
      setIsReporting(false);
    }
  };

  const announceSummary = useCallback((questions: OpenItem[]) => {
    if (!shouldAnnounceSummary(announcedQuestions.current, questions)) return;
    announcedQuestions.current = questions;
    const id = nextId.current++;
    setMessages((current) => [
      ...withoutSummaryThinking(current),
      { id: `summary-${id}`, kind: 'ai', text: greeting(questions.length) },
    ]);
  }, []);

  const runSummary = useCallback(
    async (trigger: 'manual' | 'auto') => {
      setMessages((current) => [
        ...withoutSummaryThinking(current),
        { id: SUMMARY_THINKING_ID, kind: 'thinking' },
      ]);
      const result = await roomAi.summarize(trigger);
      // 같은 questions 배열이면 announceSummary 가 일찍 끝나므로 말풍선부터 지운다.
      setMessages(withoutSummaryThinking);
      if (result?.status === 'ready') announceSummary(result.questions);
    },
    [announceSummary, roomAi],
  );

  useEffect(() => {
    if (roomAi.summary.status !== 'idle') return;
    // 아직 정리본이 없는 처음 상태. 문장 없이 질문만 있는 정리본은 알린다.
    if (roomAi.summary.lines.length === 0 && roomAi.summary.questions.length === 0) return;
    announceSummary(roomAi.summary.questions);
  }, [announceSummary, roomAi.summary]);

  const handleRetrySummary = () => {
    void runSummary('manual');
  };

  const handleSend = async (text: string) => {
    if (isSummaryRequestText(text)) {
      await runSummary('manual');
      return;
    }

    const id = nextId.current++;
    const history: AiReplyTurn[] = messages
      .flatMap((message): AiReplyTurn[] =>
        message.kind === 'user' || message.kind === 'ai'
          ? [{ role: message.kind, text: message.text }]
          : [],
      )
      .slice(-MAX_HISTORY);
    const thinkingId = `thinking-${id}`;
    setMessages((current) => [
      ...current,
      { id: `me-${id}`, kind: 'user', text },
      { id: thinkingId, kind: 'thinking' },
    ]);

    // 실패해도 생각 중 말풍선이 남지 않게 빨간 안내 말풍선으로 바꾼다.
    let answer: AiChatMessage = { id: `ai-${id}`, kind: 'error', text: REPLY_FAILED_TEXT };
    try {
      const reply = await postAiReply(
        {
          roomTitle: roomName || '채팅방',
          messages: toAiRequestMessages(chatLog),
          // 고른 답이 쌓여도 api 의 줄 수 상한을 넘지 않게 자른다.
          summaryLines: clipSummaryLines(roomAi.summary.lines),
          history,
          text,
        },
        accessToken,
      );
      answer = { id: `ai-${id}`, kind: 'ai', text: reply.text };
    } catch {
      // answer 는 위의 안내 말풍선 그대로
    }
    setMessages((current) =>
      current.map((message) => (message.id === thinkingId ? answer : message)),
    );
  };

  const handleChangeLine = (index: number, text: string) =>
    roomAi.setSummary((current) => ({
      ...current,
      lines: current.lines.map((line, lineIndex) => (lineIndex === index ? text : line)),
    }));

  const handleShareConfirm = (text: string) => {
    onShareToRoom?.(text);
    setShareText(null);
  };

  return (
    <View style={styles.overlay}>
      <AiPanel onClose={onClose}>
        <AiChat
          summary={roomAi.summary}
          messages={messages}
          hasChat={hasChat}
          canSummarize={roomAi.canSummarize}
          hasNewChat={roomAi.hasNewChat}
          onSend={(text) => void handleSend(text)}
          onSummarize={() => void runSummary('manual')}
          onAskAbout={(openItemId) =>
            setMessages((current) => [
              ...current,
              { id: `q-${openItemId}`, kind: 'question', openItemId },
            ])
          }
          onAnswer={(openItemId, optionIndex) => {
            const item = roomAi.summary.questions.find((question) => question.id === openItemId);
            const option = item?.options[optionIndex];
            if (item && option) {
              const decision = { itemKey: item.itemKey, chip: item.chip, label: option.label };
              // 같은 항목(itemKey)에 전에 고른 답이 있으면 그 답 줄만 새 답으로 바꾼다.
              const previous = findDecision(decisions.current, item.itemKey);
              const nextDecisions = withDecision(decisions.current, decision);
              decisions.current = nextDecisions;
              roomAi.setSummary((current) => ({
                ...current,
                lines: linesWithDecision(current.lines, decision, previous, nextDecisions),
              }));
            }
            setMessages((current) =>
              decideOpenItem(current, roomAi.summary.questions, openItemId, optionIndex),
            );
          }}
          onAskVote={onAskVote}
          onSkip={(openItemId) =>
            setMessages((current) =>
              decideOpenItem(current, roomAi.summary.questions, openItemId, null),
            )
          }
          onChangeLine={handleChangeLine}
          onRetrySummary={handleRetrySummary}
          onShareMessage={setShareText}
          onReportMessage={(messageId, text) => setReportTarget({ id: messageId, text })}
          onConfirm={() => setShareText(roomAi.summary.lines.join('\n'))}
        />
      </AiPanel>
      <AiShareDialog
        isVisible={shareText !== null}
        roomName={roomName}
        memberCount={memberCount}
        text={shareText ?? ''}
        onCancel={() => setShareText(null)}
        onConfirm={handleShareConfirm}
      />
      <ReportDialog
        key={reportTarget?.id ?? 'closed'}
        target={reportTarget === null ? null : { author: 'AI', text: reportTarget.text }}
        isSubmitting={isReporting}
        onCancel={() => setReportTarget(null)}
        onConfirm={(reason) => void handleReportConfirm(reason)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
  },
});

export default AiRoomPanel;
