import { MESSAGE_MAX_LENGTH } from '@sumo-ai/shared';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import EmphasisText from '@/components/ai/EmphasisText';
import { theme } from '@/styles/theme';

// AI 와 정리한 내용을 채팅방에 보내기 전 확인 창. 내용 상자를 누르면 그 자리에서 고친다.
// 시안: AI 진행 · 채팅방에 보내기 / AI · 보낼 내용 수정 중
// text 는 줄바꿈(\n)으로 나눈다. 첫 줄은 진하게, 나머지 줄은 옅게 보인다.
type AiShareDialogProps = {
  isVisible: boolean;
  roomName: string;
  memberCount: number;
  text: string;
  onCancel: () => void;
  onConfirm: (text: string) => void;
};

function AiShareDialog(props: AiShareDialogProps) {
  // 창을 열 때마다 고친 내용 · 수정 상태를 처음부터 시작한다.
  return props.isVisible ? <ShareDialogBody key={props.text} {...props} /> : null;
}

function ShareDialogBody({ roomName, memberCount, text, onCancel, onConfirm }: AiShareDialogProps) {
  const [sharedText, setSharedText] = useState(text);
  const [draft, setDraft] = useState<string | null>(null);
  const isEditing = draft !== null;
  // 채팅방에는 굵게 표시(**) 없이 글자만 보낸다.
  const plainText = (draft ?? sharedText).replaceAll('**', '').trim();
  const isTooLong = plainText.length > MESSAGE_MAX_LENGTH;

  // ponytail: 입력칸은 굵게(**)를 못 보여 줘서 고치기 시작하면 굵게 표시를 뺀다. 굵게까지 고치려면 서식 입력기가 필요하다.
  const handleEditPress = () => setDraft(sharedText.replaceAll('**', ''));
  const handleEditCancel = () => setDraft(null);
  const handleEditDone = () => {
    if (draft !== null && draft.trim() !== '') setSharedText(draft.trim());
    setDraft(null);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text style={styles.title}>{isEditing ? '보낼 내용 수정' : '채팅방에 보낼까요?'}</Text>
          <Text style={styles.subtitle}>
            {roomName} · {memberCount}명 모두에게 보여요
          </Text>

          {isEditing ? (
            <TextInput
              value={draft}
              onChangeText={setDraft}
              multiline
              autoFocus
              accessibilityLabel="보낼 내용"
              style={[styles.box, styles.input]}
            />
          ) : (
            <Pressable
              onPress={handleEditPress}
              accessibilityRole="button"
              accessibilityLabel="보낼 내용 수정하기"
              style={[styles.box, styles.preview]}
            >
              <ScrollView style={styles.previewScroll} nestedScrollEnabled>
                {sharedText.split('\n').map((line, index) => (
                  <EmphasisText
                    key={index}
                    text={line}
                    style={[styles.body, index > 0 && styles.bodySub]}
                  />
                ))}
              </ScrollView>
            </Pressable>
          )}

          {isTooLong && (
            <Text style={styles.tooLong} accessibilityLiveRegion="polite">
              {MESSAGE_MAX_LENGTH.toLocaleString()}자까지 보낼 수 있어요. 지금{' '}
              {plainText.length.toLocaleString()}자예요. 내용을 눌러 줄여 주세요.
            </Text>
          )}

          <View style={styles.actions}>
            <Pressable
              onPress={isEditing ? handleEditCancel : onCancel}
              accessibilityRole="button"
              style={[styles.button, styles.cancelButton]}
            >
              <Text style={styles.cancelText}>취소</Text>
            </Pressable>
            <Pressable
              onPress={isEditing ? handleEditDone : () => onConfirm(plainText)}
              disabled={!isEditing && isTooLong}
              accessibilityRole="button"
              accessibilityState={{ disabled: !isEditing && isTooLong }}
              style={[
                styles.button,
                styles.confirmButton,
                !isEditing && isTooLong && styles.disabledButton,
              ]}
            >
              <Text style={styles.confirmText}>{isEditing ? '수정 완료' : '보내기'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(17,17,19,.45)',
  },
  dialog: {
    paddingTop: 22,
    paddingHorizontal: 18,
    paddingBottom: theme.space.lg,
    borderRadius: 18,
    backgroundColor: theme.color.bg.surface,
    boxShadow: '0 20px 25px rgba(0,0,0,.2)',
  },
  title: { ...theme.typography.title18, textAlign: 'center', color: theme.color.text.primary },
  subtitle: {
    ...theme.typography.caption13,
    marginTop: theme.space.xs,
    textAlign: 'center',
    color: theme.color.text.tertiary,
  },
  tooLong: {
    ...theme.typography.caption13,
    marginTop: theme.space.sm,
    color: theme.color.status.error,
  },
  disabledButton: { opacity: 0.4 },
  box: {
    marginTop: theme.space.lg,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: theme.radius.md,
  },
  preview: {
    maxHeight: 220,
    borderColor: theme.color.brand.primaryBorder,
    backgroundColor: theme.color.brand.primarySoft,
  },
  previewScroll: {
    maxHeight: 194,
  },
  input: {
    ...theme.typography.body14,
    lineHeight: 22.4,
    minHeight: 97,
    maxHeight: 220,
    textAlignVertical: 'top',
    borderColor: theme.color.brand.primary,
    backgroundColor: theme.color.bg.surface,
    color: theme.color.text.primary,
  },
  body: { ...theme.typography.body14, lineHeight: 22.4, color: theme.color.text.primary },
  bodySub: { color: theme.color.text.secondary },
  actions: { flexDirection: 'row', gap: theme.space.sm, marginTop: theme.space.lg },
  button: {
    flex: 1,
    height: 48,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: { backgroundColor: theme.color.bg.muted },
  confirmButton: { backgroundColor: theme.color.brand.primary },
  cancelText: { ...theme.typography.body15Medium, color: theme.color.text.primary },
  confirmText: { ...theme.typography.body15Medium, color: theme.color.text.onDark },
});

export default AiShareDialog;
