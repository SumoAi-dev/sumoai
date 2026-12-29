import type { ReportReason, ReportSnapshotLine } from '@sumo-ai/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AiRoomPanel from '@/components/ai/AiRoomPanel';
import ChatHeader from '@/components/chat-room/ChatHeader';
import MessageComposer from '@/components/chat-room/MessageComposer';
import MessageItem from '@/components/chat-room/MessageItem';
import ReportDialog from '@/components/chat-room/ReportDialog';
import { useMessageSuggestions } from '@/hooks/useMessageSuggestions';
import { postReport } from '@/lib/api';
import { toAppError } from '@/lib/appError';
import { loadChatMessages, saveChatMessages } from '@/lib/roomSession';
import { toAiChatLog } from '@/mocks/aiMock';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import {
  findSampleMessages,
  findSampleRoom,
  sampleMembers,
  type ChatMessage,
} from '@/mocks/chatRoomMock';
import { theme } from '@/styles/theme';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

type ReportTarget = {
  id: string;
  author: string;
  time: string;
  text: string;
  targetType: 'message' | 'ai_message';
};

function toReportTarget(message: ChatMessage): ReportTarget | null {
  if (message.type === 'member') {
    return {
      id: message.id,
      author: message.author,
      time: message.time,
      text: message.text,
      targetType: 'message',
    };
  }
  if (message.type === 'ai') {
    return {
      id: message.id,
      author: 'AI',
      time: message.time,
      text: message.text,
      targetType: 'ai_message',
    };
  }
  return null;
}

function chatLine(message: ChatMessage): ReportSnapshotLine | null {
  if (message.type === 'member') {
    return { author: message.author, content: message.text };
  }
  if (message.type === 'mine') {
    return { author: '나', content: message.text };
  }
  if (message.type === 'ai') {
    return { author: 'AI', content: message.text };
  }
  return null;
}

function chatLines(messages: ChatMessage[]) {
  return messages.map(chatLine).filter((line): line is ReportSnapshotLine => line !== null);
}

function nearbyLines(messages: ChatMessage[], messageId: string) {
  const index = messages.findIndex((message) => message.id === messageId);
  if (index < 0) {
    return { before: [], after: [] };
  }
  return {
    before: chatLines(messages.slice(Math.max(0, index - 3), index)),
    after: chatLines(messages.slice(index + 1, index + 4)),
  };
}

const handleBackPress = () => goBackOrReplace('/rooms');

function nowTime() {
  return new Date().toLocaleTimeString('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function nextSeq(messages: ChatMessage[], prefix: string) {
  return messages.reduce((max, message) => {
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(message.id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
}

// 채팅방. 메시지는 이 앱이 켜져 있는 동안 방마다 기억한다. 복사 · 신고 전송은 확인 창까지만 뜬다.
export default function ChatRoomScreen() {
  const router = useRouter();
  const { id, ai } = useLocalSearchParams<{ id: string; ai?: string }>();
  const room = findSampleRoom(id);
  const [messages, setMessages] = useState<ChatMessage[]>(
    () => loadChatMessages(room.id) ?? findSampleMessages(room.id),
  );
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const nextMineId = useRef(nextSeq(messages, 'mine'));
  const chatLog = useMemo(() => toAiChatLog(messages), [messages]);
  const { accessToken } = useAuth();
  const { showToast } = useToast();
  const [isReporting, setIsReporting] = useState(false);
  const { suggestions, isLoading: isSuggesting } = useMessageSuggestions({
    roomTitle: room.title,
    chatLog,
    accessToken,
  });
  // AI 창은 주소의 ai=1 로 연다. 정보 패널에서 돌아올 때도 같은 채팅방에 파라미터만 얹는다.
  const isAiOpen = ai === '1';

  const handleMenuPress = () =>
    router.push({ pathname: '/rooms/[id]/info', params: { id: room.id } });
  const handleReportPress = (message: ChatMessage) => setReportTarget(toReportTarget(message));
  const handleReportClose = () => setReportTarget(null);
  const handleReportConfirm = async (reason: ReportReason) => {
    if (!reportTarget || !accessToken || isReporting) {
      return;
    }
    setIsReporting(true);
    try {
      const nearby = nearbyLines(messages, reportTarget.id);
      await postReport(accessToken, {
        targetType: reportTarget.targetType,
        reason,
        roomTitle: room.title,
        clientTargetId: reportTarget.id,
        author: reportTarget.author,
        content: reportTarget.text,
        before: nearby.before,
        after: nearby.after,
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
  const handleAiOpen = () => router.setParams({ ai: '1' });
  const handleAiClose = () => router.setParams({ ai: undefined });
  const handleVoteCreatePress = () =>
    router.push({ pathname: '/vote/create', params: { roomId: room.id } });
  const handleSend = (text: string) => {
    nextMineId.current += 1;
    setMessages((current) => [
      ...current,
      { id: `mine-${nextMineId.current}`, type: 'mine', text },
    ]);
  };
  const handleShareToRoom = (text: string) => {
    setMessages((current) => [
      ...current,
      {
        // 신고 대상을 이 id 로 구분한다. 앱을 다시 켜도 예전 글과 겹치지 않게 시각을 쓴다.
        id: `share-${Date.now()}`,
        type: 'ai',
        time: nowTime(),
        text: text.replaceAll('**', ''),
        actionLabel: 'AI 창 열기',
      },
    ]);
    handleAiClose();
  };

  useEffect(() => {
    saveChatMessages(room.id, messages);
  }, [messages, room.id]);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ChatHeader onBackPress={handleBackPress} onMenuPress={handleMenuPress}>
          <Text style={styles.title} numberOfLines={1}>
            {room.title}
          </Text>
          <Text style={styles.subtitle}>멤버 4 · AI</Text>
        </ChatHeader>

        <ScrollView contentContainerStyle={styles.messages}>
          <Text style={styles.date}>오늘</Text>
          {messages.map((message) => (
            <MessageItem
              key={message.id}
              message={message}
              onReportPress={handleReportPress}
              onAiActionPress={handleAiOpen}
            />
          ))}
        </ScrollView>

        <MessageComposer
          suggestions={suggestions}
          chipHint={isSuggesting ? 'AI가 보낼 말을 고르는 중이에요' : undefined}
          onAiPress={handleAiOpen}
          onSend={handleSend}
        />
      </KeyboardAvoidingView>

      <ReportDialog
        key={reportTarget?.id ?? 'closed'}
        target={reportTarget}
        isSubmitting={isReporting}
        onCancel={handleReportClose}
        onConfirm={(reason) => void handleReportConfirm(reason)}
      />

      {/* 닫아도 요약 · 대화를 유지하려고 패널을 지우지 않고 숨긴다. */}
      <View
        style={isAiOpen ? styles.aiLayer : styles.aiLayerHidden}
        pointerEvents={isAiOpen ? 'auto' : 'none'}
      >
        <AiRoomPanel
          key={room.id}
          roomId={room.id}
          roomName={room.title}
          memberCount={sampleMembers.length}
          chatLog={chatLog}
          onClose={handleAiClose}
          onAskVote={handleVoteCreatePress}
          onShareToRoom={handleShareToRoom}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
  },
  title: {
    ...theme.typography.title17,
    color: theme.color.text.primary,
  },
  subtitle: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
  },
  aiLayer: {
    ...StyleSheet.absoluteFill,
  },
  aiLayerHidden: {
    display: 'none',
  },
  messages: {
    gap: theme.space.lg,
    paddingVertical: 20,
    paddingHorizontal: theme.space.lg,
  },
  date: {
    ...theme.typography.small12,
    textAlign: 'center',
    color: theme.color.text.placeholder,
  },
});
