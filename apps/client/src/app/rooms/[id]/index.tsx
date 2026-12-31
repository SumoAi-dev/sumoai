import {
  MESSAGE_PAGE_DEFAULT_LIMIT,
  type AiChatLogMessage,
  type ReportReason,
} from '@sumo-ai/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AiRoomPanel from '@/components/ai/AiRoomPanel';
import ChatHeader from '@/components/chat-room/ChatHeader';
import {
  toAiChatLog,
  toChatRoomMessages,
  toPendingRows,
  type ChatRoomMessage,
} from '@/components/chat-room/chatRoomMessage';
import MessageComposer from '@/components/chat-room/MessageComposer';
import MessageItem from '@/components/chat-room/MessageItem';
import ReportDialog from '@/components/chat-room/ReportDialog';
import ErrorBanner from '@/components/ui/ErrorBanner';
import useMessagesQuery from '@/hooks/queries/useMessagesQuery';
import useRoomQuery from '@/hooks/queries/useRoomQuery';
import { useMarkRoomRead } from '@/hooks/useMarkRoomRead';
import { useMessageSuggestions } from '@/hooks/useMessageSuggestions';
import { useRoomChat } from '@/hooks/useRoomChat';
import { postReport } from '@/lib/api';
import { toAppError } from '@/lib/appError';
import type { OpenItem } from '@/mocks/aiMock';
import { useAuth } from '@/providers/AuthProvider';
import { useIsSocketConnected } from '@/providers/SocketProvider';
import { useToast } from '@/providers/ToastProvider';
import { toVoteAiDraftParams } from '@/screens/vote/voteAiDraft';
import { theme } from '@/styles/theme';
import { goBackOrReplace } from '@/utils/goBackOrReplace';
import { mergeMessages } from '@/utils/mergeMessages';
import { toLoadErrorMessage } from '@/utils/toLoadErrorMessage';

type ReportTarget = { id: string; author: string; time: string; text: string };

function toReportTarget(message: ChatRoomMessage): ReportTarget | null {
  if (message.type === 'member') {
    return { id: message.id, author: message.author, time: message.time, text: message.text };
  }
  if (message.type === 'ai') {
    return { id: message.id, author: 'AI', time: message.time, text: message.text };
  }
  return null;
}

const EMPTY_CHAT_LOG: AiChatLogMessage[] = [];

const handleBackPress = () => goBackOrReplace('/rooms');

// 채팅방. 지난 메시지는 조회 API 로, 새 메시지는 소켓으로 받는다.
export default function ChatRoomScreen() {
  const router = useRouter();
  const { id: roomId, ai } = useLocalSearchParams<{ id: string; ai?: string }>();
  const { user, accessToken } = useAuth();
  const roomQuery = useRoomQuery(roomId);
  const messagesQuery = useMessagesQuery(roomId);
  const { data: messagesData, dataUpdatedAt, hasNextPage, isFetchingNextPage } = messagesQuery;
  const { liveMessages, pendingMessages, sendMessage, retryMessage } = useRoomChat(roomId);
  const isConnected = useIsSocketConnected();
  const room = roomQuery.data;
  const roomTitle = room?.title ?? '';
  const memberCount = room?.members.length ?? 0;
  const isLoading = roomQuery.isLoading || messagesQuery.isLoading;
  const error = roomQuery.error ?? messagesQuery.error;
  const myUserId = user?.id ?? null;

  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [isReporting, setIsReporting] = useState(false);
  const { showToast } = useToast();

  // 저장된 메시지 (최신이 맨 앞)
  const savedMessages = useMemo(
    () => mergeMessages(messagesData?.pages.flatMap((page) => page.messages) ?? [], liveMessages),
    [messagesData, liveMessages],
  );

  // 대화를 화면에 보여 준 뒤에만 읽은 것으로 저장한다
  useMarkRoomRead(roomId, isLoading ? undefined : savedMessages[0]?.id);

  const messages = useMemo(() => {
    const latestAt = Date.parse(savedMessages[0]?.createdAt ?? '') || 0;
    return [
      ...toPendingRows(pendingMessages, savedMessages),
      ...toChatRoomMessages(savedMessages, {
        myUserId,
        now: new Date(Math.max(dataUpdatedAt, latestAt)),
        hasOlder: hasNextPage,
      }),
    ];
  }, [savedMessages, pendingMessages, myUserId, dataUpdatedAt, hasNextPage]);

  // AI 에는 최근 메시지만 넘긴다. 위로 올려 옛날 대화를 받을 때마다 AI 를 다시 부르지 않게 한다.
  const chatLog = useMemo(() => {
    const recent = savedMessages.slice(0, MESSAGE_PAGE_DEFAULT_LIMIT);
    const rows = toChatRoomMessages(recent, { myUserId, now: new Date(0), hasOlder: true });
    return toAiChatLog(rows.toReversed());
  }, [savedMessages, myUserId]);

  const { suggestions, isLoading: isSuggesting } = useMessageSuggestions({
    roomTitle,
    // 방 제목을 받기 전에는 AI 를 부르지 않는다
    chatLog: room ? chatLog : EMPTY_CHAT_LOG,
    accessToken,
  });
  // AI 창은 주소의 ai=1 로 연다. 정보 패널에서 돌아올 때도 같은 채팅방에 파라미터만 얹는다.
  const isAiOpen = ai === '1';

  const handleMenuPress = () =>
    router.push({ pathname: '/rooms/[id]/info', params: { id: roomId } });
  const handleReportPress = (message: ChatRoomMessage) => setReportTarget(toReportTarget(message));
  const handleReportClose = () => setReportTarget(null);
  const handleReportConfirm = async (reason: ReportReason) => {
    if (!reportTarget || !accessToken || isReporting) {
      return;
    }
    setIsReporting(true);
    try {
      await postReport(accessToken, {
        targetType: 'message',
        reason,
        roomId,
        messageId: reportTarget.id,
      });
      // 기다리는 사이 다른 메시지의 신고 창을 열었으면 그 창은 닫지 않는다.
      setReportTarget((current) => (current?.id === reportTarget.id ? null : current));
      showToast('신고를 접수했어요');
    } catch (caught) {
      showToast(
        toAppError(caught).code === 'REPORT_ALREADY_EXISTS'
          ? '이미 신고한 메시지예요'
          : '신고하지 못했어요. 다시 시도해 주세요.',
      );
    } finally {
      setIsReporting(false);
    }
  };
  const handleAiOpen = () => router.setParams({ ai: '1' });
  const handleAiClose = () => router.setParams({ ai: undefined });
  // AI 질문으로 채운 투표 만들기 화면을 연다. itemKey 도 같이 넘겨서, 마감되면 AI 정리가 이 키로 결과를 찾는다.
  const handleAskVote = (item: OpenItem) =>
    router.push({ pathname: '/vote/create', params: { roomId, ...toVoteAiDraftParams(item) } });
  // AI 답변 · 요약을 내 메시지로 방에 보낸다. 방 사람들 모두에게 보인다.
  const handleShareToRoom = (text: string) => {
    sendMessage(text);
    handleAiClose();
  };
  // 목록을 뒤집어 그려서 '끝'은 화면 맨 위다. 위로 다 올리면 더 오래된 메시지를 받는다.
  const handleEndReached = () => {
    if (hasNextPage && !messagesQuery.isFetching && !messagesQuery.isFetchNextPageError) {
      void messagesQuery.fetchNextPage();
    }
  };
  const handleRetry = () => {
    if (roomQuery.error) {
      void roomQuery.refetch();
    }
    if (messagesQuery.isFetchNextPageError) {
      void messagesQuery.fetchNextPage();
    } else if (messagesQuery.error) {
      void messagesQuery.refetch();
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ChatHeader onBackPress={handleBackPress} onMenuPress={handleMenuPress}>
          <Text style={styles.title} numberOfLines={1}>
            {roomTitle}
          </Text>
          {room && (
            <Text style={styles.subtitle}>
              {isConnected ? `멤버 ${memberCount} · AI` : '연결 중…'}
            </Text>
          )}
        </ChatHeader>

        {error && (
          <View style={styles.error}>
            <ErrorBanner message={toLoadErrorMessage(error)} onRetry={handleRetry} />
          </View>
        )}

        {isLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator
              accessibilityLabel="대화 불러오는 중"
              color={theme.color.brand.primary}
            />
          </View>
        ) : (
          // inverted: 최신 메시지가 맨 아래에 오고, 들어오자마자 맨 아래가 보인다.
          <FlatList
            inverted
            data={messages}
            keyExtractor={(message) => message.id}
            renderItem={({ item }) => (
              <MessageItem
                message={item}
                onReportPress={handleReportPress}
                onAiActionPress={handleAiOpen}
                onRetryPress={retryMessage}
              />
            )}
            onEndReached={handleEndReached}
            ListFooterComponent={
              isFetchingNextPage ? (
                <ActivityIndicator
                  accessibilityLabel="지난 대화 불러오는 중"
                  color={theme.color.brand.primary}
                />
              ) : undefined
            }
            style={styles.list}
            contentContainerStyle={styles.messages}
          />
        )}

        <MessageComposer
          suggestions={suggestions}
          chipHint={isSuggesting ? 'AI가 보낼 말을 고르는 중이에요' : undefined}
          onAiPress={handleAiOpen}
          onSend={room ? sendMessage : undefined}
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
        {room && (
          <AiRoomPanel
            key={room.id}
            roomId={room.id}
            roomName={room.title}
            memberCount={memberCount}
            chatLog={chatLog}
            onClose={handleAiClose}
            onAskVote={handleAskVote}
            onShareToRoom={handleShareToRoom}
          />
        )}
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
  error: {
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.lg,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    flex: 1,
  },
  messages: {
    // 메시지가 적으면 위에서부터 채운다 (뒤집힌 목록이라 flex-end 가 화면 위쪽이다)
    flexGrow: 1,
    justifyContent: 'flex-end',
    gap: theme.space.lg,
    paddingVertical: 20,
    paddingHorizontal: theme.space.lg,
  },
});
