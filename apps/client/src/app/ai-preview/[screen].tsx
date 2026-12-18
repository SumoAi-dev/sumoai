import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AiChatTab from '@/components/ai/AiChatTab';
import AiChipBar from '@/components/ai/AiChipBar';
import AiMark from '@/components/ai/AiMark';
import AiPanel, { type AiPanelTab } from '@/components/ai/AiPanel';
import AiRecordingPill from '@/components/ai/AiRecordingPill';
import AiResultCard from '@/components/ai/AiResultCard';
import AiShareDialog from '@/components/ai/AiShareDialog';
import AiSuggestionSheet from '@/components/ai/AiSuggestionSheet';
import AiSummarizingCard from '@/components/ai/AiSummarizingCard';
import AiSummaryError from '@/components/ai/AiSummaryError';
import AiSummaryTab from '@/components/ai/AiSummaryTab';
import Avatar from '@/components/ai/Avatar';
import Icon from '@/components/ai/Icon';
import {
  allSetSummary,
  emptySummary,
  mockAiMessages,
  mockSummary,
  type AiChatMessage,
  type Summary,
} from '@/lib/ai/mockAi';
import type { PreviewScreen } from '@/lib/ai/previewScreens';
import { theme } from '@/styles/theme';

// 개발용: 시안 4 의 AI 화면을 상태 하나씩 그린다. 목록은 /ai-preview.
// 채팅방 배경(PreviewChatRoom)은 채팅 담당 화면이 생기면 그걸로 바꾼다.
function openPreview(screen: PreviewScreen) {
  router.push({ pathname: '/ai-preview/[screen]', params: { screen } });
}

export default function AiPreviewScreen() {
  const { screen } = useLocalSearchParams<{ screen: PreviewScreen }>();
  const firstOpen = mockSummary.open[0];
  if (!firstOpen) return null;

  switch (screen) {
    case 'chat-suggest':
      return (
        <PreviewChatRoom
          extra={
            <AiResultCard
              time="14:06"
              text="대화를 정리해 3박 4일 일정 초안을 만들고, 추가 의견 3개를 붙였어요."
              actionLabel="일정 초안 · 추가 의견 보기"
              onPressAction={() => openPreview('ai-question')}
            />
          }
          bottom={
            <AiSuggestionSheet
              title="AI 의견"
              items={[
                {
                  id: 'summarize',
                  title: '방금 대화, 정리해 드릴까요?',
                  description: `일정 이야기 ${mockSummary.pendingMessageCount}개 · AI에서 정리해요`,
                  onPress: () => openPreview('chat-summarizing'),
                },
                {
                  id: firstOpen.id,
                  title: `${firstOpen.label}, 투표로 정할까요?`,
                  description: firstOpen.reason,
                  onPress: () => openPreview('ai-question'),
                },
                {
                  id: 'ai-chat',
                  title: 'MoAI와 따로 이야기하기',
                  description: '나만 보는 1:1 대화에서 의견을 나눠요',
                  onPress: () => openPreview('ai-chat'),
                },
              ]}
              onClose={() => openPreview('chat-summarizing')}
            />
          }
        />
      );
    case 'chat-summarizing':
      return (
        <PreviewChatRoom
          extra={<AiSummarizingCard messageCount={mockSummary.messageCount} foundCount={mockSummary.pendingMessageCount} />}
          bottom={
            <AiChipBar
              chips={[{ id: firstOpen.id, label: firstOpen.chip, onPress: () => openPreview('ai-question') }]}
              onExpand={() => openPreview('chat-suggest')}
            />
          }
        />
      );
    case 'ai-question':
      return <PanelPreview messages={[{ id: 'q', kind: 'question', openItemId: firstOpen.id }]} />;
    case 'ai-chat':
      return <PanelPreview messages={mockAiMessages} />;
    case 'ai-suggestions':
      return <PanelPreview messages={mockAiMessages} isSuggestionOpenByDefault />;
    case 'ai-thinking':
      return (
        <PanelPreview
          messages={[
            ...mockAiMessages.slice(1),
            { id: 't1', kind: 'me', text: '교토도 하루 넣고, 예산은 1인 80만 원으로 하자!' },
            { id: 't2', kind: 'thinking' },
          ]}
        />
      );
    case 'ai-all-set':
      return <PanelPreview summary={allSetSummary} messages={ALL_SET_MESSAGES} />;
    case 'ai-share':
      return <PanelPreview messages={mockAiMessages} isShareOpenByDefault />;
    case 'ai-empty':
      return <PanelPreview summary={emptySummary} messages={[]} />;
    case 'summary':
      return <PanelPreview messages={mockAiMessages} initialTab="summary" />;
    case 'summary-empty':
      return <PanelPreview summary={emptySummary} messages={[]} initialTab="summary" />;
    case 'error':
      return <AiSummaryError onRetry={() => openPreview('chat-summarizing')} onBack={() => router.back()} />;
    default:
      return <PreviewChatRoom extra={<Text style={styles.notFound}>없는 화면: {screen}</Text>} />;
  }
}

const ALL_SET_MESSAGES: AiChatMessage[] = [
  { id: 'a1', kind: 'me', text: '교토도 하루 넣고, 예산은 1인 80만 원으로 하자!' },
  {
    id: 'a2',
    kind: 'allSet',
    text: '좋아요! 교토 하루와 예산까지 정해져서 **모두 정했어요.** 아래 내용으로 확정해서 채팅방에 공유할까요?',
  },
];

type PanelPreviewProps = {
  messages: AiChatMessage[];
  summary?: Summary;
  initialTab?: AiPanelTab;
  isSuggestionOpenByDefault?: boolean;
  isShareOpenByDefault?: boolean;
};

// AI 시트 + 가짜 응답. 보내면 '생각 중' 을 잠깐 보여 주고 정해진 답을 단다.
function PanelPreview({
  messages: initialMessages,
  summary = mockSummary,
  initialTab = 'ai',
  isSuggestionOpenByDefault = false,
  isShareOpenByDefault = false,
}: PanelPreviewProps) {
  const [tab, setTab] = useState(initialTab);
  const [messages, setMessages] = useState(initialMessages);
  const [isShareOpen, setIsShareOpen] = useState(isShareOpenByDefault);
  const nextId = useRef(0);
  const replyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(replyTimer.current), []);

  const push = (...added: AiChatMessage[]) => setMessages((current) => [...current, ...added]);
  const makeId = () => `p${nextId.current++}`;

  const handleSend = (text: string) => {
    push({ id: makeId(), kind: 'me', text }, { id: 'thinking', kind: 'thinking' });
    replyTimer.current = setTimeout(() => {
      setMessages((current) =>
        current.map((message) =>
          message.kind === 'thinking'
            ? { id: makeId(), kind: 'ai', text: '(미리보기 답) 좋아요, **그 내용**으로 정리에 반영할게요.' }
            : message,
        ),
      );
    }, 1500);
  };

  const handleAskAbout = (openItemId: string) => push({ id: makeId(), kind: 'question', openItemId });

  const handleNextQuestion = (openItemId: string) => {
    const open = summary.open;
    const next = open[open.findIndex((item) => item.id === openItemId) + 1];
    if (next) handleAskAbout(next.id);
  };

  return (
    <PreviewChatRoom>
      <AiPanel tab={tab} onChangeTab={setTab} onClose={() => router.back()}>
        {tab === 'ai' ? (
          <AiChatTab
            summary={summary}
            messages={messages}
            onOpenSummary={() => setTab('summary')}
            onSend={handleSend}
            onAskAbout={handleAskAbout}
            onAnswer={() => undefined}
            onAskVote={() => router.back()}
            onSkip={handleNextQuestion}
            onChangeDecided={() => openPreview('ai-question')}
            onConfirm={() => router.back()}
            isSuggestionOpenByDefault={isSuggestionOpenByDefault}
          />
        ) : (
          <AiSummaryTab summary={summary} onSummarize={() => openPreview('chat-summarizing')} />
        )}
      </AiPanel>
      <AiShareDialog
        isVisible={isShareOpen}
        roomName="일본 여행 방"
        memberCount={4}
        authorName="재영"
        headline="예산은 **1인 80만 원 안쪽**으로 하면 어때?"
        bullets={['항공 30만 · 숙소 25만 · 유니버설 12만', '교토를 넣어도 교통비 2만 원 정도만 늘어요']}
        onEdit={() => setIsShareOpen(false)}
        onCancel={() => setIsShareOpen(false)}
        onConfirm={() => setIsShareOpen(false)}
      />
    </PreviewChatRoom>
  );
}

type PreviewChatRoomProps = {
  extra?: ReactNode;
  bottom?: ReactNode;
  children?: ReactNode;
};

// 채팅방 배경 흉내. 채팅 담당 화면이 아니라 AI 화면을 얹어 보려는 용도.
function PreviewChatRoom({ extra, bottom, children }: PreviewChatRoomProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="뒤로" style={styles.iconButton}>
          <Icon name="chevronLeft" size={20} />
        </Pressable>
        <View style={styles.headerBody}>
          <Text style={styles.roomName}>일본 여행 방</Text>
          <Text style={styles.roomMeta}>멤버 4 · AI</Text>
        </View>
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.chat}>
        <Text style={styles.day}>오늘</Text>
        <MemberMessage name="민지" time="14:02" text="1월 셋째 주에 오사카 3박 4일 어때? 유니버설은 꼭 가고 싶어." />
        <MemberMessage name="수환" time="14:04" text="좋아! 난 교토 하루 넣고 싶어. 시장 먹방도." />
        <View style={styles.myRow}>
          <Text style={styles.myBubble}>숙소는 난바 쪽이면 이동 편할 듯.</Text>
        </View>
        <AiRecordingPill text="AI가 일정 관련 내용을 기록하고 있어요" />
        <MemberMessage name="지우" time="14:05" text="난 다 좋아. 예산만 너무 안 높으면!" />
        {extra}
      </ScrollView>

      {bottom}
      <View style={[styles.inputRow, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
        <View style={styles.inputField}>
          <TextInput placeholder="메시지 입력" placeholderTextColor={theme.color.text.placeholder} style={styles.input} />
          <Pressable
            onPress={() => openPreview('chat-suggest')}
            accessibilityRole="button"
            accessibilityLabel="AI 진행 상황 보기"
            style={styles.markButton}
          >
            <AiMark size={16} />
          </Pressable>
        </View>
        <View style={styles.sendButton}>
          <Icon name="send" color={theme.color.text.onDark} strokeWidth={2.2} />
        </View>
      </View>

      {children}
    </View>
  );
}

function MemberMessage({ name, time, text }: { name: string; time: string; text: string }) {
  return (
    <View style={styles.memberRow}>
      <Avatar label={name} />
      <View style={styles.flex}>
        <Text style={styles.memberMeta}>
          {name} · {time}
        </Text>
        <Text style={styles.memberText}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  screen: { flex: 1, backgroundColor: theme.color.bg.surface },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
    paddingTop: 6,
    paddingRight: theme.space.md,
    paddingBottom: theme.space.md,
    paddingLeft: theme.space.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.border.divider,
  },
  iconButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  headerBody: { flex: 1, marginLeft: theme.space.xs },
  roomName: { ...theme.typography.title17, color: theme.color.text.primary },
  roomMeta: { ...theme.typography.small12, color: theme.color.text.tertiary },
  chat: { paddingVertical: 20, paddingHorizontal: theme.space.lg, gap: theme.space.lg },
  day: { ...theme.typography.small12, textAlign: 'center', color: theme.color.text.placeholder },
  memberRow: { flexDirection: 'row', gap: 10, paddingRight: 50 },
  memberMeta: { ...theme.typography.small12, color: theme.color.text.tertiary },
  memberText: { ...theme.typography.body15, color: theme.color.text.primary },
  myRow: { alignItems: 'flex-end' },
  myBubble: {
    ...theme.typography.body15,
    maxWidth: '78%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 4,
    overflow: 'hidden',
    backgroundColor: theme.color.text.primary,
    color: theme.color.text.onDark,
  },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, paddingTop: 10, paddingHorizontal: theme.space.lg },
  inputField: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: 22,
  },
  input: { ...theme.typography.body15, flex: 1, height: 40, paddingVertical: 0, paddingLeft: 2, color: theme.color.text.primary },
  markButton: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    backgroundColor: theme.color.brand.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.text.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFound: { ...theme.typography.body14, color: theme.color.status.error },
});
