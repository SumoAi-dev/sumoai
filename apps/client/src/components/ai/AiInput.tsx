import { MAX_AI_TEXT_LENGTH } from '@sumo-ai/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import AiMark from '@/components/ai/AiMark';
import { ChevronDownIcon, SendIcon } from '@/components/icons/Icons';
import { theme } from '@/styles/theme';

// AI 창 아래 입력창 'AI와 의견 나누기…'. 안쪽 AI 버튼은 자판 자리의 AI 의견을 여닫는다.
// onCollapse 가 있으면(AI 의견이 열려 있으면) 왼쪽에 접기 버튼이 붙는다.
type AiInputProps = {
  onSend: (text: string) => void;
  onPressMark: () => void;
  isMarkActive: boolean;
  isDisabled?: boolean;
  onCollapse?: () => void;
  onFocus?: () => void;
};

function AiInput({
  onSend,
  onPressMark,
  isMarkActive,
  isDisabled = false,
  onCollapse,
  onFocus,
}: AiInputProps) {
  const [draft, setDraft] = useState('');
  const trimmedDraft = draft.trim();
  const canSend = trimmedDraft !== '' && trimmedDraft.length <= MAX_AI_TEXT_LENGTH && !isDisabled;

  const handleSend = () => {
    if (!canSend) return;
    onSend(trimmedDraft);
    setDraft('');
  };

  return (
    <View style={styles.row}>
      {onCollapse && (
        <Pressable
          onPress={onCollapse}
          accessibilityRole="button"
          accessibilityLabel="AI 의견 접기"
          style={styles.collapseButton}
        >
          <ChevronDownIcon />
        </Pressable>
      )}
      <View style={styles.field}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={handleSend}
          onFocus={onFocus}
          placeholder="AI와 의견 나누기…"
          placeholderTextColor={theme.color.text.placeholder}
          accessibilityLabel="AI에게 보낼 메시지"
          returnKeyType="send"
          maxLength={MAX_AI_TEXT_LENGTH}
          style={styles.input}
        />
        <Pressable
          onPress={onPressMark}
          accessibilityRole="button"
          accessibilityLabel={isMarkActive ? '추가 의견 닫기' : 'AI 진행 상황 보기'}
          style={styles.markButton}
        >
          <AiMark size={16} />
        </Pressable>
      </View>
      <Pressable
        onPress={handleSend}
        disabled={!canSend}
        accessibilityRole="button"
        accessibilityLabel="보내기"
        accessibilityState={{ disabled: !canSend }}
        style={styles.sendButton}
      >
        <SendIcon />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space.sm },
  field: {
    flex: 1,
    minWidth: 0,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: theme.space.lg,
    paddingRight: 5,
    borderWidth: 1,
    borderColor: theme.color.brand.primary,
    borderRadius: 22,
  },
  // 버튼은 26px 이지만 왼쪽으로 6px 내밀어서 입력칸과의 간격은 20px 자리만 차지한다 (시안)
  collapseButton: {
    width: 26,
    height: 44,
    marginLeft: -6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    ...theme.typography.body15,
    flex: 1,
    minWidth: 0,
    height: 40,
    paddingVertical: 0,
    color: theme.color.text.primary,
  },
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
    backgroundColor: theme.color.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AiInput;
