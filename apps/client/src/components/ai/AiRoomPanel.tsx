import { isSummaryRequestText, type AiChatLogMessage, type AiReplyTurn } from '@sumo-ai/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import AiChat from '@/components/ai/AiChat';
import AiPanel from '@/components/ai/AiPanel';
import AiShareDialog from '@/components/ai/AiShareDialog';
import { decideOpenItem } from '@/components/ai/decideOpenItem';
import ReportDialog from '@/components/chat-room/ReportDialog';
import { useRoomAi } from '@/hooks/useRoomAi';
import { postAiReply } from '@/lib/api';
import { SAMPLE_AI_CHAT_LOG, type AiChatMessage } from '@/mocks/aiMock';

interface AiRoomPanelProps {
  roomId?: string;
  roomName: string;
  memberCount: number;
  // AI 가 읽을 단체방 대화. 바뀔 때마다 같은 배열을 넘긴다. 없으면 예시 대화.
  chatLog?: AiChatLogMessage[];
  onClose: () => void;
  onAskVote: () => void;
}

const THINKING: AiChatMessage = { id: 'thinking', kind: 'thinking' };
const REPLY_FAILED_TEXT = '답을 가져오지 못했어요. 잠시 뒤 다시 보내 주세요.';
// api 가 받는 지난 대화 수 (ai.controller 의 history 최대값)
const MAX_HISTORY = 50;

const withoutThinking = (messages: AiChatMessage[]) =>
  messages.filter((message) => message.kind !== 'thinking');

function greeting(questionCount: number) {
  return questionCount > 0
    ? `대화를 정리했어요. 아직 정하지 않은 게 **${questionCount}개** 있어요. 아래에서 하나씩 골라 볼까요?`
    : '대화를 정리했어요. 지금은 더 정할 게 없어요.';
}

// 채팅방 위에 올리는 AI 창. 저장된 정리본을 보여 주고, 요약 버튼 · 입력으로 다시 정리한다.
// 보내기 · 신고 전송은 아직 기능이 없어 확인 창까지만 뜬다.
function AiRoomPanel({
  roomId,
  roomName,
  memberCount,
  chatLog = SAMPLE_AI_CHAT_LOG,
  onClose,
  onAskVote,
}: AiRoomPanelProps) {
  const roomAi = useRoomAi({
    roomId: roomId ?? roomName,
    roomTitle: roomName || '채팅방',
    chatLog,
  });
  const hasChat = chatLog.length > 0;
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [shareText, setShareText] = useState<string | null>(null);
  const [reportText, setReportText] = useState<string | null>(null);
  const nextId = useRef(0);
  const announcedCount = useRef(0);

  const announceSummary = useCallback((questionCount: number, analyzedCount: number) => {
    if (analyzedCount === 0 || announcedCount.current === analyzedCount) return;
    announcedCount.current = analyzedCount;
    const id = nextId.current++;
    setMessages((current) => [
      ...withoutThinking(current),
      { id: `summary-${id}`, kind: 'ai', text: greeting(questionCount) },
    ]);
  }, []);

  const runSummary = useCallback(
    async (trigger: 'manual' | 'auto') => {
      setMessages((current) => [...withoutThinking(current), THINKING]);
      const result = await roomAi.summarize(trigger);
      if (!result) {
        setMessages(withoutThinking);
        return;
      }
      if (result.status === 'ready') announceSummary(result.questions.length, result.analyzedCount);
      else setMessages(withoutThinking);
    },
    [announceSummary, roomAi],
  );

  useEffect(() => {
    if (roomAi.summary.status !== 'idle') return;
    if (roomAi.summary.lines.length === 0) return;
    announceSummary(roomAi.summary.questions.length, roomAi.analyzedCount);
  }, [announceSummary, roomAi.analyzedCount, roomAi.summary]);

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
    setMessages((current) => [...current, { id: `me-${id}`, kind: 'user', text }, THINKING]);

    // 실패해도 생각 중 말풍선이 남지 않게 빨간 안내 말풍선으로 바꾼다.
    let answer: AiChatMessage = { id: `ai-${id}`, kind: 'error', text: REPLY_FAILED_TEXT };
    try {
      const reply = await postAiReply({
        roomTitle: roomName,
        messages: chatLog,
        summaryLines: roomAi.summary.lines,
        history,
        text,
      });
      answer = { id: `ai-${id}`, kind: 'ai', text: reply.text };
    } catch {
      // answer 는 위의 안내 말풍선 그대로
    }
    setMessages((current) =>
      current.map((message) => (message.kind === 'thinking' ? answer : message)),
    );
  };

  const handleChangeLine = (index: number, text: string) =>
    roomAi.setSummary((current) => ({
      ...current,
      lines: current.lines.map((line, lineIndex) => (lineIndex === index ? text : line)),
    }));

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
          onAnswer={(openItemId, optionIndex) =>
            setMessages((current) =>
              decideOpenItem(current, roomAi.summary.questions, openItemId, optionIndex),
            )
          }
          onAskVote={onAskVote}
          onSkip={(openItemId) =>
            setMessages((current) =>
              decideOpenItem(current, roomAi.summary.questions, openItemId, null),
            )
          }
          onChangeLine={handleChangeLine}
          onRetrySummary={handleRetrySummary}
          onShareMessage={setShareText}
          onReportMessage={setReportText}
          onConfirm={() => setShareText(roomAi.summary.lines.join('\n'))}
        />
      </AiPanel>
      <AiShareDialog
        isVisible={shareText !== null}
        roomName={roomName}
        memberCount={memberCount}
        text={shareText ?? ''}
        onCancel={() => setShareText(null)}
        onConfirm={() => setShareText(null)}
      />
      <ReportDialog
        target={reportText === null ? null : { author: 'AI', text: reportText }}
        onCancel={() => setReportText(null)}
        onConfirm={() => setReportText(null)}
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
