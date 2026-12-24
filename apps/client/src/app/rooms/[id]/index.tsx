import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AiRoomPanel from '@/components/ai/AiRoomPanel';
import ChatHeader from '@/components/chat-room/ChatHeader';
import MessageComposer from '@/components/chat-room/MessageComposer';
import MessageItem from '@/components/chat-room/MessageItem';
import ReportDialog from '@/components/chat-room/ReportDialog';
import { useMessageSuggestions } from '@/hooks/useMessageSuggestions';
import { toAiChatLog } from '@/mocks/aiMock';
import { useAuth } from '@/providers/AuthProvider';
import {
  sampleMessages,
  findSampleRoom,
  sampleMembers,
  type ChatMessage,
} from '@/mocks/chatRoomMock';
import { theme } from '@/styles/theme';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

type ReportTarget = { author: string; time: string; text: string };

function toReportTarget(message: ChatMessage): ReportTarget | null {
  if (message.type === 'member') {
    return { author: message.author, time: message.time, text: message.text };
  }
  if (message.type === 'ai') {
    return { author: 'AI', time: message.time, text: message.text };
  }
  return null;
}

const handleBackPress = () => goBackOrReplace('/rooms');

// 채팅방. 메시지는 아직 이 화면에만 쌓인다. 복사 · 신고 전송은 확인 창까지만 뜬다.
export default function ChatRoomScreen() {
  const router = useRouter();
  const { id, ai } = useLocalSearchParams<{ id: string; ai?: string }>();
  const room = findSampleRoom(id);
  const [messages, setMessages] = useState<ChatMessage[]>(sampleMessages);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const nextMineId = useRef(0);
  const chatLog = useMemo(() => toAiChatLog(messages), [messages]);
  const { accessToken } = useAuth();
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
        target={reportTarget}
        onCancel={handleReportClose}
        onConfirm={handleReportClose}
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
