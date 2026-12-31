import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AiAllSetCard from '@/components/ai/AiAllSetCard';
import AiChipBar from '@/components/ai/AiChipBar';
import AiInput from '@/components/ai/AiInput';
import AiQuestionCard from '@/components/ai/AiQuestionCard';
import AiSuggestionPanel from '@/components/ai/AiSuggestionPanel';
import AiSummaryCard from '@/components/ai/AiSummaryCard';
import Avatar from '@/components/ai/Avatar';
import EmphasisText from '@/components/ai/EmphasisText';
import {
  AlertCircleIcon,
  CheckIcon,
  CopyIcon,
  ReportIcon,
  ShareToChatIcon,
} from '@/components/icons/Icons';
import Toast from '@/components/ui/Toast';
import type { AiChatMessage, OpenItem, Summary } from '@/mocks/aiMock';
import { theme } from '@/styles/theme';

// AI 창 안쪽: 세 줄 요약 · AI 와의 1:1 대화 · 칩 · 입력창 · 자판 자리 AI 의견
// 시안 ③ AI 묶음 (12/22): 요약 접힘 · 펼침 · 문장 바꾸기 / 추가 질문 카드 / 생각 중 / 모두 정함 /
// 빈 화면 / 추가 의견 (자판 자리) / 메시지 복사됨 / AI 정리 실패 알림
type AiChatProps = {
  summary: Summary;
  messages: AiChatMessage[];
  hasChat: boolean;
  canSummarize: boolean;
  hasNewChat: boolean;
  onSend: (text: string) => void;
  onSummarize: () => void;
  onAskAbout: (openItemId: string) => void;
  onAnswer: (openItemId: string, optionIndex: number) => void;
  onAskVote: (item: OpenItem) => void;
  onSkip: (openItemId: string) => void;
  onChangeLine: (index: number, text: string) => void;
  onRetrySummary: () => void;
  onShareMessage: (text: string) => void;
  onReportMessage: (messageId: string, text: string) => void;
  onConfirm: () => void;
};

const TOAST_DURATION_MS = 2000;

type ToastState = { message: string; hasCheck: boolean } | null;

function AiChat({
  summary,
  messages,
  hasChat,
  canSummarize,
  hasNewChat,
  onSend,
  onSummarize,
  onAskAbout,
  onAnswer,
  onAskVote,
  onSkip,
  onChangeLine,
  onRetrySummary,
  onShareMessage,
  onReportMessage,
  onConfirm,
}: AiChatProps) {
  const insets = useSafeAreaInsets();
  const [isSuggestionOpen, setIsSuggestionOpen] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const isAnalyzing = summary.status === 'analyzing';
  const isEmpty =
    messages.length === 0 &&
    summary.lines.length === 0 &&
    summary.questions.length === 0 &&
    !isAnalyzing;
  const isThinking = messages.some((message) => message.kind === 'thinking') || isAnalyzing;
  const isAllSet = messages.some((message) => message.kind === 'confirm');
  const askedIds = messages.flatMap((message) =>
    message.kind === 'question' ? [message.openItemId] : [],
  );
  const suggestions = summary.questions.filter((item) => !askedIds.includes(item.id));
  const hasSuggestions = suggestions.length > 0 && !isEmpty && !isAllSet;
  const isPanelOpen = isSuggestionOpen && hasSuggestions;

  const showToast = (message: string, hasCheck: boolean) => {
    clearTimeout(toastTimer.current);
    setToast({ message, hasCheck });
    toastTimer.current = setTimeout(() => setToast(null), TOAST_DURATION_MS);
  };

  const handleChangeLine = (index: number, text: string) => {
    onChangeLine(index, text);
    showToast('문장을 바꿨어요', false);
  };

  // ponytail: expo-clipboard 가 아직 없어서 알림만 띄운다. 설치하면 여기서 Clipboard.setStringAsync(text) 를 부른다.
  const handleCopy = () => showToast('메시지가 복사되었어요', true);

  const handleAskAbout = (openItemId: string) => {
    setIsSuggestionOpen(false);
    onAskAbout(openItemId);
  };

  const renderTools = (messageId: string, text: string) => (
    <MessageTools
      onShare={() => onShareMessage(text)}
      onCopy={handleCopy}
      onReport={() => onReportMessage(messageId, text)}
    />
  );

  const renderMessage = (message: AiChatMessage) => {
    switch (message.kind) {
      case 'user':
        return (
          <View key={message.id} style={styles.myRow}>
            <Text style={[styles.bubbleText, styles.myBubble]}>{message.text}</Text>
          </View>
        );
      case 'thinking':
        return (
          <AiRow key={message.id}>
            <ThinkingBubble />
          </AiRow>
        );
      case 'question': {
        const item = summary.questions.find((open) => open.id === message.openItemId);
        if (!item) return null;
        return (
          <AiRow key={message.id} tools={renderTools(message.id, item.question)}>
            <AiQuestionCard
              item={item}
              position={summary.questions.indexOf(item) + 1}
              total={summary.questions.length}
              onAnswer={(index) => onAnswer(item.id, index)}
              onAskVote={() => onAskVote(item)}
              onSkip={() => onSkip(item.id)}
            />
          </AiRow>
        );
      }
      case 'confirm':
        return (
          <View key={message.id} style={styles.allSet}>
            <AiRow isWide>
              <EmphasisText text={message.text} style={[styles.bubbleText, styles.aiBubble]} />
            </AiRow>
            <AiAllSetCard
              lines={summary.lines}
              onChangeLine={handleChangeLine}
              onConfirm={onConfirm}
            />
          </View>
        );
      case 'ai':
        return (
          <AiRow key={message.id} tools={renderTools(message.id, message.text)}>
            <EmphasisText text={message.text} style={[styles.bubbleText, styles.aiBubble]} />
          </AiRow>
        );
      case 'error':
        return (
          <AiRow key={message.id}>
            <Text style={[styles.bubbleText, styles.aiBubble, styles.errorBubble]}>
              {message.text}
            </Text>
          </AiRow>
        );
      default:
        return null;
    }
  };

  return (
    <>
      {summary.status === 'failed' && <SummaryErrorAlert onRetry={onRetrySummary} />}

      {isAnalyzing && messages.length === 0 && summary.lines.length === 0 ? (
        <View style={styles.empty}>
          <Avatar label="AI" tone="ai" size={60} />
          <Text style={styles.emptyTitle}>대화를 정리하고 있어요</Text>
          <Text style={styles.emptyBody}>잠시만 기다려 주세요.</Text>
        </View>
      ) : isEmpty ? (
        <View style={styles.empty}>
          <Avatar label="AI" tone="ai" size={60} />
          <Text style={styles.emptyTitle}>
            {hasChat ? '대화를 정리할 수 있어요' : 'AI가 대화를 기다리고 있어요'}
          </Text>
          <Text style={styles.emptyBody}>
            {hasChat
              ? '요약을 누르면 지금까지의 대화를 세 줄로 정리해요.'
              : '궁금한 점이나 같이 정하고 싶은 걸\n아래에 입력해 보세요.'}
          </Text>
          {hasChat && (
            <Pressable
              onPress={onSummarize}
              disabled={!canSummarize}
              accessibilityRole="button"
              accessibilityLabel="요약"
              style={[styles.summarizeButton, !canSummarize && styles.summarizeButtonDisabled]}
            >
              <Text style={styles.summarizeButtonText}>요약</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <View style={[styles.body, isAllSet && styles.bodyAllSet]}>
          {!isAllSet && summary.lines.length > 0 && (
            <AiSummaryCard lines={summary.lines} onChangeLine={handleChangeLine} />
          )}
          {!isAllSet && hasNewChat && canSummarize && (
            <Pressable
              onPress={onSummarize}
              accessibilityRole="button"
              accessibilityLabel="다시 요약"
              style={styles.resummarizeButton}
            >
              <Text style={styles.resummarizeText}>다시 요약</Text>
            </Pressable>
          )}
          <ScrollView style={styles.scroll} contentContainerStyle={styles.messages}>
            {messages.map(renderMessage)}
          </ScrollView>
          {toast && (
            <Toast
              message={toast.message}
              icon={toast.hasCheck ? <CheckIcon size={16} /> : undefined}
              style={styles.toast}
            />
          )}
        </View>
      )}

      <View
        style={
          isPanelOpen
            ? styles.inputOnly
            : [
                styles.bottom,
                !hasSuggestions && styles.bottomNoChips,
                { paddingBottom: Math.max(insets.bottom, theme.space.md) },
              ]
        }
      >
        {!isPanelOpen && hasSuggestions && (
          <View style={styles.chipWrap}>
            <AiChipBar
              chips={suggestions.map((item) => ({
                id: item.id,
                label: item.chip,
                onPress: () => handleAskAbout(item.id),
              }))}
              onExpand={() => setIsSuggestionOpen(true)}
            />
          </View>
        )}
        <AiInput
          onSend={onSend}
          onPressMark={() => setIsSuggestionOpen((open) => !open)}
          isMarkActive={isPanelOpen}
          isDisabled={isThinking}
          onCollapse={isPanelOpen ? () => setIsSuggestionOpen(false) : undefined}
          onFocus={isPanelOpen ? () => setIsSuggestionOpen(false) : undefined}
        />
      </View>
      {isPanelOpen && (
        <AiSuggestionPanel
          items={suggestions.map((item) => ({
            id: item.id,
            label: item.question,
            onPress: () => handleAskAbout(item.id),
          }))}
        />
      )}
    </>
  );
}

// isWide: 오른쪽 아이콘 자리(74px)를 비우지 않는다 (모두 정함 말풍선)
function AiRow({
  children,
  tools,
  isWide = false,
}: {
  children: ReactNode;
  tools?: ReactNode;
  isWide?: boolean;
}) {
  return (
    <View style={[styles.aiRow, !isWide && styles.aiRowWithTools]}>
      <Avatar label="AI" tone="ai" size={26} />
      <View style={styles.aiColumn}>{children}</View>
      {tools}
    </View>
  );
}

// AI 말 오른쪽 위 아이콘 셋: 채팅방에 보내기 · 복사 · 신고
function MessageTools({
  onShare,
  onCopy,
  onReport,
}: {
  onShare: () => void;
  onCopy: () => void;
  onReport: () => void;
}) {
  const tools = [
    { label: '채팅방에 보내기', icon: <ShareToChatIcon />, onPress: onShare },
    { label: '메시지 복사하기', icon: <CopyIcon size={16} />, onPress: onCopy },
    { label: '메시지 신고하기', icon: <ReportIcon size={16} />, onPress: onReport },
  ];

  return (
    <View style={styles.tools}>
      {tools.map((tool) => (
        <Pressable
          key={tool.label}
          onPress={tool.onPress}
          accessibilityRole="button"
          accessibilityLabel={tool.label}
          hitSlop={4}
          style={styles.toolButton}
        >
          {tool.icon}
        </Pressable>
      ))}
    </View>
  );
}

// 새 대화를 정리하지 못했을 때 AI 창 맨 위에 붙는 짧은 알림
function SummaryErrorAlert({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={styles.alertWrap}>
      <View style={styles.alert} accessibilityRole="alert">
        <AlertCircleIcon />
        <Text style={styles.alertText}>새 대화를 정리하지 못했어요</Text>
        <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retryButton}>
          <Text style={styles.retryText}>다시 시도</Text>
        </Pressable>
      </View>
    </View>
  );
}

// 시안의 '생각 중이에요' 점 3개. 가운데 점 #7F9AF0 은 시안 전용 색
function ThinkingBubble() {
  return (
    <View
      style={styles.thinking}
      accessibilityLabel="AI가 생각 중이에요"
      accessibilityLiveRegion="polite"
    >
      <View style={styles.dots}>
        {[theme.color.brand.primary, '#7F9AF0', theme.color.brand.primaryBorder].map((color) => (
          <View key={color} style={[styles.dot, { backgroundColor: color }]} />
        ))}
      </View>
      <Text style={styles.thinkingText}>생각 중이에요</Text>
    </View>
  );
}

const aiBubbleShape = {
  borderTopLeftRadius: 4,
  borderTopRightRadius: 14,
  borderBottomLeftRadius: 14,
  borderBottomRightRadius: 14,
  backgroundColor: theme.color.brand.primarySoft,
  borderWidth: 1,
  borderColor: theme.color.brand.primaryLine,
};

// #FBEFEB: 시안의 오류 알림 배경 (theme 에 없음)
const ERROR_SOFT = '#FBEFEB';

const styles = StyleSheet.create({
  body: { flex: 1, paddingTop: theme.space.xs, paddingHorizontal: 20, gap: theme.space.md },
  bodyAllSet: { paddingTop: theme.space.sm },
  scroll: { flex: 1 },
  messages: { gap: 10, paddingBottom: theme.space.lg },
  allSet: { gap: theme.space.md },
  aiRow: { flexDirection: 'row', gap: theme.space.sm },
  // 오른쪽 74px 는 복사 · 신고 아이콘 자리
  aiRowWithTools: { paddingRight: 74 },
  // 말풍선은 남은 너비를 다 쓴다 (시안). 생각 중 말풍선만 내용만큼.
  aiColumn: { flex: 1, minWidth: 0 },
  bubbleText: { ...theme.typography.body14, paddingVertical: 9, paddingHorizontal: theme.space.md },
  aiBubble: { ...aiBubbleShape, color: theme.color.text.primary, overflow: 'hidden' },
  errorBubble: {
    borderWidth: 1,
    borderColor: theme.color.status.error,
    backgroundColor: ERROR_SOFT,
    color: theme.color.status.error,
  },
  myRow: { alignItems: 'flex-end' },
  myBubble: {
    maxWidth: '78%',
    borderTopLeftRadius: 14,
    borderTopRightRadius: 4,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    overflow: 'hidden',
    backgroundColor: theme.color.text.primary,
    color: theme.color.text.onDark,
  },
  tools: { position: 'absolute', top: -2, right: 0, flexDirection: 'row', gap: 2 },
  toolButton: {
    width: 22,
    height: 22,
    opacity: 0.45,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thinking: {
    ...aiBubbleShape,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  dots: { flexDirection: 'row', gap: theme.space.xs },
  dot: { width: 6, height: 6, borderRadius: 3 },
  thinkingText: { ...theme.typography.caption13, color: theme.color.text.tertiary },
  toast: { bottom: 10 },
  alertWrap: { paddingTop: theme.space.xs, paddingBottom: theme.space.sm, paddingHorizontal: 20 },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingVertical: theme.space.xs,
    paddingLeft: theme.space.md,
    paddingRight: 6,
    borderRadius: 10,
    backgroundColor: ERROR_SOFT,
  },
  alertText: {
    ...theme.typography.caption13,
    flex: 1,
    minWidth: 0,
    color: theme.color.status.error,
  },
  retryButton: { minHeight: 36, justifyContent: 'center', paddingHorizontal: theme.space.sm },
  retryText: {
    ...theme.typography.caption13Medium,
    color: theme.color.status.error,
    textDecorationLine: 'underline',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.space.xxl,
    paddingBottom: 40,
  },
  emptyTitle: {
    ...theme.typography.body16SemiBold,
    marginTop: 14,
    color: theme.color.text.primary,
  },
  emptyBody: {
    ...theme.typography.caption13,
    marginTop: 6,
    textAlign: 'center',
    color: theme.color.text.tertiary,
  },
  summarizeButton: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 22,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summarizeButtonDisabled: { backgroundColor: theme.color.border.default },
  summarizeButtonText: { ...theme.typography.body15Medium, color: theme.color.text.onDark },
  resummarizeButton: {
    alignSelf: 'flex-start',
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    backgroundColor: theme.color.brand.primarySoft,
  },
  resummarizeText: { ...theme.typography.caption13, color: theme.color.brand.primary },
  bottom: {
    paddingHorizontal: theme.space.lg,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.divider,
  },
  bottomNoChips: { paddingTop: 10 },
  chipWrap: { marginHorizontal: -theme.space.lg },
  inputOnly: { paddingVertical: theme.space.sm, paddingHorizontal: theme.space.lg },
});

export default AiChat;
