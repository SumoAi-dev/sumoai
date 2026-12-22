import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AiAllSetCard from '@/components/ai/AiAllSetCard';
import AiChipBar from '@/components/ai/AiChipBar';
import AiInput from '@/components/ai/AiInput';
import AiQuestionCard from '@/components/ai/AiQuestionCard';
import AiSuggestionSheet from '@/components/ai/AiSuggestionSheet';
import AiSummaryStrip from '@/components/ai/AiSummaryStrip';
import Avatar from '@/components/ai/Avatar';
import EmphasisText from '@/components/ai/EmphasisText';
import type { Summary } from '@/components/ai/AiSummaryTab';
import { theme } from '@/styles/theme';

export type AiChatMessage =
  | { id: string; kind: 'ai'; text: string }
  | { id: string; kind: 'me'; text: string }
  | { id: string; kind: 'thinking' }
  | { id: string; kind: 'question'; openItemId: string }
  | { id: string; kind: 'allSet'; text: string };

// AI 시트의 'AI' 탭: 요약 띠 · AI 와의 1:1 대화 · 추가 의견 칩 · 입력창
// 시안: AI 진행 · AI / 추가 질문 카드 / 추가 의견 펼침 / 생각 중 / 모두 정함 / 빈 화면 · AI
type AiChatTabProps = {
  summary: Summary;
  messages: AiChatMessage[];
  onOpenSummary: () => void;
  onSend: (text: string) => void;
  onAskAbout: (openItemId: string) => void;
  onAnswer: (openItemId: string, optionIndex: number) => void;
  onAskVote: (openItemId: string) => void;
  onSkip: (openItemId: string) => void;
  onChangeDecided: (key: string) => void;
  onConfirm: () => void;
  isSuggestionOpenByDefault?: boolean;
};

function AiChatTab({
  summary,
  messages,
  onOpenSummary,
  onSend,
  onAskAbout,
  onAnswer,
  onAskVote,
  onSkip,
  onChangeDecided,
  onConfirm,
  isSuggestionOpenByDefault = false,
}: AiChatTabProps) {
  const insets = useSafeAreaInsets();
  const [isSuggestionOpen, setIsSuggestionOpen] = useState(isSuggestionOpenByDefault);

  const isThinking = messages.some((message) => message.kind === 'thinking');
  const openItems = summary.open.filter((item) => item.status === 'open');
  const askedIds = messages.flatMap((message) =>
    message.kind === 'question' ? [message.openItemId] : [],
  );
  const suggestions = openItems.filter((item) => !askedIds.includes(item.id));
  const hasSuggestions = suggestions.length > 0 && !isThinking;
  const isEmpty = messages.length === 0;

  const handleAskAbout = (openItemId: string) => {
    setIsSuggestionOpen(false);
    onAskAbout(openItemId);
  };

  return (
    <>
      {isEmpty ? (
        <View style={styles.empty}>
          <Avatar label="AI" tone="ai" size={60} />
          <Text style={styles.emptyTitle}>AI가 대화를 기다리고 있어요</Text>
          <Text style={styles.emptyBody}>
            궁금한 점이나 같이 정하고 싶은 걸{'\n'}아래에 입력해 보세요.
          </Text>
        </View>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
          <AiSummaryStrip summary={summary} onPress={onOpenSummary} />
          <View style={styles.messages}>
            {messages.map((message) => {
              if (message.kind === 'me') return <MyBubble key={message.id} text={message.text} />;
              if (message.kind === 'thinking') {
                return (
                  <AiRow key={message.id}>
                    <ThinkingBubble />
                  </AiRow>
                );
              }
              if (message.kind === 'question') {
                const item = openItems.find((open) => open.id === message.openItemId);
                if (!item) return null;
                return (
                  <AiRow key={message.id}>
                    <AiQuestionCard
                      item={item}
                      position={openItems.indexOf(item) + 1}
                      total={openItems.length}
                      onAnswer={(index) => onAnswer(item.id, index)}
                      onAskVote={() => onAskVote(item.id)}
                      onSkip={() => onSkip(item.id)}
                    />
                  </AiRow>
                );
              }
              return (
                <AiRow key={message.id}>
                  <View style={styles.aiColumn}>
                    <EmphasisText
                      text={message.text}
                      style={[styles.bubbleText, styles.aiBubble]}
                    />
                    {message.kind === 'allSet' && (
                      <AiAllSetCard
                        items={summary.decided}
                        onChange={onChangeDecided}
                        onConfirm={onConfirm}
                      />
                    )}
                  </View>
                </AiRow>
              );
            })}
          </View>
        </ScrollView>
      )}

      <View
        style={[
          styles.bottom,
          isEmpty && styles.bottomEmpty,
          { paddingBottom: Math.max(insets.bottom, theme.space.md) },
        ]}
      >
        {hasSuggestions &&
          (isSuggestionOpen ? (
            <View style={styles.sheetWrap}>
              <AiSuggestionSheet
                title={`추가 의견 ${suggestions.length}개 · 아직 안 정했어요`}
                items={suggestions.map((item) => ({
                  id: item.id,
                  title: item.question,
                  description: item.reason,
                  onPress: () => handleAskAbout(item.id),
                }))}
                onClose={() => setIsSuggestionOpen(false)}
              />
            </View>
          ) : (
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
          ))}
        <AiInput
          onSend={onSend}
          onPressMark={() => setIsSuggestionOpen((isOpen) => !isOpen)}
          isMarkActive={isSuggestionOpen}
          isDisabled={isThinking}
        />
      </View>
    </>
  );
}

function AiRow({ children }: { children: ReactNode }) {
  return (
    <View style={styles.aiRow}>
      <Avatar label="AI" tone="ai" size={26} />
      {children}
    </View>
  );
}

function MyBubble({ text }: { text: string }) {
  return (
    <View style={styles.myRow}>
      <Text style={[styles.bubbleText, styles.myBubble]}>{text}</Text>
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

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    paddingTop: theme.space.md,
    paddingHorizontal: 20,
    paddingBottom: theme.space.lg,
    gap: theme.space.md,
  },
  messages: { gap: 10 },
  // 오른쪽 74px 는 시안의 복사 · 신고 아이콘 자리
  aiRow: { flexDirection: 'row', gap: theme.space.sm, paddingRight: 74 },
  aiColumn: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  bubbleText: { ...theme.typography.body14, paddingVertical: 9, paddingHorizontal: theme.space.md },
  aiBubble: {
    ...aiBubbleShape,
    maxWidth: '92%',
    color: theme.color.text.primary,
    overflow: 'hidden',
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
  thinking: {
    ...aiBubbleShape,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  dots: { flexDirection: 'row', gap: theme.space.xs },
  dot: { width: 6, height: 6, borderRadius: 3 },
  thinkingText: { ...theme.typography.caption13, color: theme.color.text.tertiary },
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
  bottom: {
    paddingHorizontal: theme.space.lg,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.divider,
  },
  bottomEmpty: { paddingTop: 10 },
  chipWrap: { marginHorizontal: -theme.space.lg },
  sheetWrap: { marginHorizontal: -theme.space.lg, marginTop: -10 },
});

export default AiChatTab;
