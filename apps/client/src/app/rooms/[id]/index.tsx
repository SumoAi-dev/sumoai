import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ChatHeader from '@/components/chat-room/ChatHeader';
import MessageComposer from '@/components/chat-room/MessageComposer';
import MessageItem from '@/components/chat-room/MessageItem';
import ReportDialog from '@/components/chat-room/ReportDialog';
import {
  sampleMessages,
  findSampleRoom,
  sampleSuggestions,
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

// 채팅방. 메시지 보내기 · 복사 · 신고 전송은 아직 기능이 없고, 신고 확인 창까지만 뜬다.
export default function ChatRoomScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const room = findSampleRoom(id);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const handleMenuPress = () =>
    router.push({ pathname: '/rooms/[id]/info', params: { id: room.id } });
  const handleReportPress = (message: ChatMessage) => setReportTarget(toReportTarget(message));
  const handleReportClose = () => setReportTarget(null);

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
          {sampleMessages.map((message) => (
            <MessageItem key={message.id} message={message} onReportPress={handleReportPress} />
          ))}
        </ScrollView>

        <MessageComposer suggestions={sampleSuggestions} />
      </KeyboardAvoidingView>

      <ReportDialog
        target={reportTarget}
        onCancel={handleReportClose}
        onConfirm={handleReportClose}
      />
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
