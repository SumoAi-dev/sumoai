import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import AiMark from '@/components/ai/AiMark';
import Icon from '@/components/ai/Icon';
import { theme } from '@/styles/theme';

// AI 탭 아래 입력창 'AI와 의견 나누기…'. 안쪽 AI 버튼은 추가 의견 시트를 여닫는다.
type AiInputProps = {
  onSend: (text: string) => void;
  onPressMark: () => void;
  isMarkActive: boolean;
  isDisabled?: boolean;
};

function AiInput({ onSend, onPressMark, isMarkActive, isDisabled = false }: AiInputProps) {
  const [draft, setDraft] = useState('');
  const canSend = draft.trim() !== '' && !isDisabled;

  const handleSend = () => {
    if (!canSend) return;
    onSend(draft.trim());
    setDraft('');
  };

  return (
    <View style={styles.row}>
      <View style={styles.field}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={handleSend}
          placeholder="AI와 의견 나누기…"
          placeholderTextColor={theme.color.text.placeholder}
          accessibilityLabel="AI에게 보낼 메시지"
          returnKeyType="send"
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
        <Icon name="send" color={theme.color.text.onDark} strokeWidth={2.2} />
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
    borderWidth: 1.5,
    borderColor: theme.color.brand.primary,
    borderRadius: 22,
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
