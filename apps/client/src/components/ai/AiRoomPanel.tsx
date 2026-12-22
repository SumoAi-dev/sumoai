import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import AiChat from '@/components/ai/AiChat';
import AiPanel from '@/components/ai/AiPanel';
import AiShareDialog from '@/components/ai/AiShareDialog';
import ReportDialog from '@/components/chat-room/ReportDialog';
import {
  AI_CHAT_MESSAGES_MOCK,
  AI_SUMMARY_MOCK,
  type AiChatMessage,
  type Summary,
} from '@/mocks/aiMock';

interface AiRoomPanelProps {
  roomName: string;
  memberCount: number;
  onClose: () => void;
  onAskVote: () => void;
}

// 채팅방 위에 올리는 AI 창. 대화 · 세 줄 요약 · 보내기 확인 · 신고 확인까지 여기서 조립한다.
// 보내기 · 신고 전송 · AI 답은 아직 기능이 없고 가짜로 흉내만 낸다.
function AiRoomPanel({ roomName, memberCount, onClose, onAskVote }: AiRoomPanelProps) {
  const [summary, setSummary] = useState<Summary>(AI_SUMMARY_MOCK);
  const [messages, setMessages] = useState<AiChatMessage[]>(AI_CHAT_MESSAGES_MOCK);
  // 채팅방에 보낼 내용. null 이면 확인 창을 닫는다.
  const [shareText, setShareText] = useState<string | null>(null);
  const [reportText, setReportText] = useState<string | null>(null);
  const nextId = useRef(0);
  const replyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(replyTimer.current), []);

  const handleSend = (text: string) => {
    const id = nextId.current++;
    setMessages((current) => [
      ...current,
      { id: `me-${id}`, kind: 'me', text },
      { id: 'thinking', kind: 'thinking' },
    ]);
    replyTimer.current = setTimeout(() => {
      setMessages((current) =>
        current.map((message) =>
          message.kind === 'thinking'
            ? { id: `ai-${id}`, kind: 'ai', text: '좋아요, **그 내용**으로 정리에 반영할게요.' }
            : message,
        ),
      );
    }, 1500);
  };

  const handleChangeLine = (index: number, text: string) =>
    setSummary((current) => ({
      ...current,
      lines: current.lines.map((line, lineIndex) => (lineIndex === index ? text : line)),
    }));

  return (
    <View style={styles.overlay}>
      <AiPanel onClose={onClose}>
        <AiChat
          summary={summary}
          messages={messages}
          onSend={handleSend}
          onAskAbout={(openItemId) =>
            setMessages((current) => [
              ...current,
              { id: `q-${openItemId}`, kind: 'question', openItemId },
            ])
          }
          onAnswer={() => undefined}
          onAskVote={onAskVote}
          onSkip={() => undefined}
          onChangeLine={handleChangeLine}
          onRetrySummary={() => setSummary((current) => ({ ...current, status: 'idle' }))}
          onShareMessage={setShareText}
          onReportMessage={setReportText}
          onConfirm={() => setShareText(summary.lines.join('\n'))}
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
