import { MAX_AI_TEXT_LENGTH, type AiMessageSuggestion } from '@sumo-ai/shared';
import { useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AiIcon, ChevronDownIcon, ChevronUpIcon, SendIcon } from '@/components/icons/Icons';
import { theme } from '@/styles/theme';

interface MessageComposerProps {
  // AI 추천 메시지. 칩에는 chip, 펼친 목록에는 text 를 보여 준다. 비어 있으면 안내 문구.
  suggestions: AiMessageSuggestion[];
  // 칩이 없을 때 보여 줄 안내. 없으면 기본 문구.
  chipHint?: string;
  // 넘기면 입력을 막고, 입력칸 자리에 이 안내를 보여 준다. 아직 방이 없는 새 채팅방에서 쓴다.
  disabledHint?: string;
  onAiPress?: () => void;
  onSend?: (text: string) => void;
}

// 채팅방 아래쪽: AI 추천 칩 줄 + 메시지 입력칸 + 보내기 버튼.
// 화살표를 누르면 칩 줄 대신 자판 자리에 추천 메시지 전체가 펼쳐진다. 고르면 입력칸에 들어간다.
function MessageComposer({
  suggestions,
  chipHint,
  disabledHint,
  onAiPress,
  onSend,
}: MessageComposerProps) {
  const isDisabled = disabledHint !== undefined;
  const hasSuggestions = suggestions.length > 0;
  const [draft, setDraft] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const isListOpen = isExpanded && hasSuggestions;
  const trimmedDraft = draft.trim();
  const canSend =
    trimmedDraft !== '' &&
    trimmedDraft.length <= MAX_AI_TEXT_LENGTH &&
    !isDisabled &&
    Boolean(onSend);

  const handleSend = () => {
    if (!canSend) return;
    onSend?.(trimmedDraft);
    setDraft('');
  };

  const handleExpand = () => {
    Keyboard.dismiss();
    setIsExpanded(true);
  };

  const handleSuggestionPress = (suggestion: AiMessageSuggestion) => {
    setDraft(suggestion.text);
    setIsExpanded(false);
  };

  return (
    <View>
      {!isListOpen && (
        <View style={styles.chipBar}>
          {hasSuggestions && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="AI 추천 메시지 모두 보기"
              onPress={handleExpand}
              style={styles.chipBarToggle}
            >
              <ChevronUpIcon />
            </Pressable>
          )}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.chipRow, hasSuggestions && styles.chipRowWithToggle]}
          >
            {hasSuggestions ? (
              suggestions.map((suggestion, index) => (
                <Pressable
                  key={`${index}-${suggestion.chip}`}
                  accessibilityRole="button"
                  accessibilityHint={suggestion.text}
                  onPress={() => handleSuggestionPress(suggestion)}
                  style={styles.chip}
                >
                  <Text style={styles.chipText}>{suggestion.chip}</Text>
                </Pressable>
              ))
            ) : (
              <Text style={styles.chipHint}>
                {chipHint ?? '대화가 시작되면 AI가 보낼 말을 추천해요'}
              </Text>
            )}
          </ScrollView>
        </View>
      )}

      <View style={[styles.form, isListOpen && styles.formWithList]}>
        {isListOpen && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="AI 추천 메시지 닫기"
            onPress={() => setIsExpanded(false)}
            style={styles.listClose}
          >
            <ChevronDownIcon size={20} />
          </Pressable>
        )}
        {isDisabled ? (
          <View style={[styles.inputBox, styles.inputBoxDisabled]}>
            <Text style={styles.disabledText}>{disabledHint}</Text>
          </View>
        ) : (
          <View style={styles.inputBox}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              onFocus={() => setIsExpanded(false)}
              onSubmitEditing={handleSend}
              accessibilityLabel="메시지 입력"
              placeholder="메시지 입력"
              placeholderTextColor={theme.color.text.placeholder}
              returnKeyType="send"
              maxLength={MAX_AI_TEXT_LENGTH}
              style={styles.input}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="AI 진행 상황 보기"
              onPress={onAiPress}
              style={styles.aiButton}
            >
              <AiIcon />
            </Pressable>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="보내기"
          onPress={handleSend}
          disabled={!canSend}
          style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
        >
          <SendIcon />
        </Pressable>
      </View>

      {isListOpen && (
        <ScrollView
          accessibilityLabel="AI 추천 메시지"
          style={styles.list}
          contentContainerStyle={styles.listContent}
        >
          {suggestions.map((suggestion, index) => (
            <Pressable
              key={`${index}-${suggestion.chip}`}
              accessibilityRole="button"
              onPress={() => handleSuggestionPress(suggestion)}
              style={styles.listItem}
            >
              <Text style={styles.listItemText} numberOfLines={2}>
                {suggestion.text}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chipBar: {
    backgroundColor: theme.color.bg.subtle,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: theme.color.border.divider,
  },
  chipBarToggle: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 42,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.bg.subtle,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingVertical: 10,
    paddingHorizontal: theme.space.lg,
  },
  chipRowWithToggle: {
    paddingLeft: 42,
  },
  chip: {
    height: 32,
    paddingHorizontal: 13,
    justifyContent: 'center',
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    backgroundColor: theme.color.brand.primarySoft,
  },
  chipText: {
    ...theme.typography.caption13,
    color: theme.color.brand.primary,
  },
  chipHint: {
    ...theme.typography.caption13,
    lineHeight: 32,
    color: theme.color.text.placeholder,
  },
  form: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.sm,
    paddingTop: 10,
    paddingHorizontal: theme.space.lg,
    paddingBottom: 10,
  },
  formWithList: {
    paddingLeft: theme.space.sm,
    borderTopWidth: 1,
    borderColor: theme.color.border.divider,
  },
  listClose: {
    width: 28,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 시안: 자판 자리(300)에 추천 메시지를 세로로 쌓는다.
  list: {
    height: 300,
  },
  listContent: {
    gap: 10,
    paddingTop: theme.space.md,
    paddingHorizontal: theme.space.lg,
    paddingBottom: theme.space.lg,
  },
  listItem: {
    minHeight: 50,
    justifyContent: 'center',
    paddingHorizontal: theme.space.lg,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: theme.color.brand.primaryTint,
  },
  listItemText: {
    ...theme.typography.body15,
    color: theme.color.brand.primary,
  },
  inputBox: {
    flex: 1,
    minWidth: 0,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: 22,
  },
  inputBoxDisabled: {
    paddingHorizontal: 14,
    borderColor: theme.color.border.subtle,
    backgroundColor: theme.color.bg.neutral,
  },
  // 입력칸에 lineHeight 를 주면 글자가 위로 쏠리므로(특히 iOS) 글꼴 · 크기만 쓴다.
  input: {
    fontFamily: theme.typography.body15.fontFamily,
    fontSize: theme.typography.body15.fontSize,
    flex: 1,
    minWidth: 0,
    height: 40,
    paddingVertical: 0,
    paddingLeft: 2,
    paddingRight: 6,
    textAlignVertical: 'center',
    // 웹에서 포커스 테두리가 둥근 입력칸과 따로 그려지지 않게 한다.
    outlineStyle: 'solid',
    outlineWidth: 0,
    color: theme.color.text.primary,
  },
  disabledText: {
    ...theme.typography.body15,
    color: theme.color.icon.muted,
  },
  aiButton: {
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
  sendButtonDisabled: {
    backgroundColor: theme.color.border.default,
  },
});

export default MessageComposer;
