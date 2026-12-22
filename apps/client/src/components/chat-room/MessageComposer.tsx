import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AiIcon, ChevronUpIcon, SendIcon } from '@/components/icons/Icons';
import { theme } from '@/styles/theme';

interface MessageComposerProps {
  // AI 제안 칩. 비어 있으면 안내 문구를 보여 준다.
  suggestions: string[];
  // 방 제목이 없을 때처럼 입력을 막아야 하면 true
  isDisabled?: boolean;
  onAiPress?: () => void;
  onSuggestionPress?: (suggestion: string) => void;
}

// 채팅방 아래쪽: AI 제안 칩 줄 + 메시지 입력칸 + 보내기 버튼. 아직 보내기 기능은 없다.
function MessageComposer({
  suggestions,
  isDisabled = false,
  onAiPress,
  onSuggestionPress,
}: MessageComposerProps) {
  const hasSuggestions = suggestions.length > 0;

  return (
    <View>
      <View style={styles.chipBar}>
        {hasSuggestions && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="AI 제안 모두 보기"
            onPress={onAiPress}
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
            suggestions.map((suggestion) => (
              <Pressable
                key={suggestion}
                accessibilityRole="button"
                onPress={() => onSuggestionPress?.(suggestion)}
                style={styles.chip}
              >
                <Text style={styles.chipText}>{suggestion}</Text>
              </Pressable>
            ))
          ) : (
            <Text style={styles.chipHint}>대화가 시작되면 AI가 할 만한 일을 제안해요</Text>
          )}
        </ScrollView>
      </View>

      <View style={styles.form}>
        {isDisabled ? (
          <View style={[styles.inputBox, styles.inputBoxDisabled]}>
            <Text style={styles.disabledText}>방 제목을 먼저 입력해 주세요</Text>
          </View>
        ) : (
          <View style={styles.inputBox}>
            <TextInput
              accessibilityLabel="메시지 입력"
              placeholder="메시지 입력"
              placeholderTextColor={theme.color.text.placeholder}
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
          disabled={isDisabled}
          style={[styles.sendButton, isDisabled && styles.sendButtonDisabled]}
        >
          <SendIcon />
        </Pressable>
      </View>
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
