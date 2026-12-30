import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AiRoomPanel from '@/components/ai/AiRoomPanel';
import ChatHeader from '@/components/chat-room/ChatHeader';
import MessageComposer from '@/components/chat-room/MessageComposer';
import { AddPersonIcon, AiIcon, LinkIcon } from '@/components/icons/Icons';
import ErrorBanner from '@/components/ui/ErrorBanner';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { theme } from '@/styles/theme';
import { goBackOrReplace } from '@/utils/goBackOrReplace';
import useCreateRoomMutation from '@/hooks/mutations/useCreateRoomMutation';
import useCopyInviteLink from '@/hooks/useCopyInviteLink';

const handleBackPress = () => goBackOrReplace('/rooms');
const EMPTY_CHAT_LOG: [] = [];

// 새 채팅방. 방 제목이 비어 있으면 초대하기 · 메시지 입력을 막는다.
// 초대하기를 누르면 방을 만들어 그 방으로 가고, 초대 링크를 복사한다.
export default function NewRoomScreen() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [isAiOpen, setIsAiOpen] = useState(false);
  const hasTitle = title.trim().length > 0;
  const handleAiPress = () => setIsAiOpen(true);
  const handleAiClose = () => setIsAiOpen(false);
  const createRoom = useCreateRoomMutation();
  const { copyInviteLink } = useCopyInviteLink();
  // 아직 방 ID 가 없어서 기존 샘플 방으로는 보내지 않는다.
  const handleAskVote = () => router.push('/vote/create');

  // 초대하기 버튼 눌렀을때
  const handleInvitePress = () => {
    createRoom.mutate(title.trim(), {
      onSuccess: (room) => {
        router.replace(`/rooms/${encodeURIComponent(room.id)}`);
        // 복사를 기다리지 않는다. 실패해도 방 정보 화면에서 다시 복사할 수 있다.
        void copyInviteLink(room.id);
      },
    });
  };
  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ChatHeader onBackPress={handleBackPress}>
          <TextInput
            accessibilityLabel="채팅방 제목"
            value={title}
            onChangeText={setTitle}
            maxLength={30}
            placeholder="제목을 입력해주세요"
            placeholderTextColor={theme.color.text.placeholder}
            style={styles.titleInput}
          />
          <Text style={styles.subtitle}>멤버 1 · AI</Text>
        </ChatHeader>

        {createRoom.isError && (
          <View style={styles.error}>
            <ErrorBanner
              message={ERROR_MESSAGES.roomCreateFailed}
              onRetry={hasTitle ? handleInvitePress : undefined}
            />
          </View>
        )}

        <View style={styles.body}>
          <View style={styles.icon}>
            <AddPersonIcon />
          </View>
          <Text style={styles.emptyTitle}>아직 대화가 없어요</Text>
          <Text style={styles.emptyDescription}>
            함께할 사람을 초대하고 대화를 시작해 보세요.{'\n'}AI가 대화를 기록하고 정리해 줄게요.
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={!hasTitle || createRoom.isPending}
            onPress={handleInvitePress}
            style={[styles.inviteButton, !hasTitle && styles.inviteButtonDisabled]}
          >
            <LinkIcon color={hasTitle ? theme.color.text.onDark : theme.color.text.placeholder} />
            <Text style={[styles.inviteText, !hasTitle && styles.inviteTextDisabled]}>
              초대하기
            </Text>
          </Pressable>
          {!hasTitle && (
            <Text style={styles.hint}>방 제목을 입력하면 초대하고 대화할 수 있어요</Text>
          )}
          <View style={styles.notice}>
            <AiIcon />
            <Text style={styles.noticeText}>
              이 방의 대화는 AI가 읽고 정리해요. 링크로 들어오는 사람에게도 먼저 알려 드려요.
            </Text>
          </View>
        </View>

        <MessageComposer suggestions={[]} isDisabled={!hasTitle} onAiPress={handleAiPress} />
      </KeyboardAvoidingView>

      <View
        style={isAiOpen ? styles.aiLayer : styles.aiLayerHidden}
        pointerEvents={isAiOpen ? 'auto' : 'none'}
      >
        <AiRoomPanel
          roomId="new"
          roomName={title.trim()}
          memberCount={1}
          chatLog={EMPTY_CHAT_LOG}
          onClose={handleAiClose}
          onAskVote={handleAskVote}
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
  aiLayer: {
    ...StyleSheet.absoluteFill,
  },
  aiLayerHidden: {
    display: 'none',
  },
  // 입력칸에 lineHeight 를 주면 글자가 밑줄보다 위로 쏠리므로(특히 iOS) 글꼴 · 크기만 쓴다.
  titleInput: {
    fontFamily: theme.typography.title17.fontFamily,
    fontSize: theme.typography.title17.fontSize,
    height: 26,
    padding: 0,
    textAlignVertical: 'center',
    outlineStyle: 'solid',
    outlineWidth: 0,
    borderBottomWidth: 1.5,
    borderBottomColor: theme.color.brand.primary,
    color: theme.color.text.primary,
  },
  subtitle: {
    ...theme.typography.small12,
    marginTop: 2,
    color: theme.color.text.tertiary,
  },
  error: {
    paddingHorizontal: theme.space.lg,
    paddingTop: theme.space.md,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space.md,
    paddingHorizontal: theme.space.xxl,
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.neutral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    ...theme.typography.title17,
    fontFamily: theme.typography.body16Medium.fontFamily,
    color: theme.color.text.primary,
  },
  emptyDescription: {
    ...theme.typography.body14,
    textAlign: 'center',
    color: theme.color.text.tertiary,
  },
  inviteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 44,
    marginTop: theme.space.sm,
    paddingHorizontal: 22,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.text.primary,
  },
  inviteButtonDisabled: {
    backgroundColor: theme.color.border.subtle,
  },
  inviteText: {
    ...theme.typography.body15Medium,
    color: theme.color.text.onDark,
  },
  inviteTextDisabled: {
    color: theme.color.text.placeholder,
  },
  hint: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
  notice: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: theme.space.sm,
    paddingVertical: 10,
    paddingHorizontal: theme.space.md,
    borderRadius: 10,
    backgroundColor: theme.color.brand.primarySoft,
  },
  noticeText: {
    ...theme.typography.small12,
    flex: 1,
    color: theme.color.text.secondary,
  },
});
