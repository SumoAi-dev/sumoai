import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import AiMark from '@/components/ai/AiMark';
import EmphasisText from '@/components/ai/EmphasisText';
import { theme } from '@/styles/theme';

// AI 와 정리한 내용을 채팅방에 보내기 전 확인 창 (시안: AI 진행 · 채팅방에 보내기)
type AiShareDialogProps = {
  isVisible: boolean;
  roomName: string;
  memberCount: number;
  authorName: string;
  headline: string;
  bullets: string[];
  onEdit: () => void;
  onCancel: () => void;
  onConfirm: () => void;
};

function AiShareDialog({
  isVisible,
  roomName,
  memberCount,
  authorName,
  headline,
  bullets,
  onEdit,
  onCancel,
  onConfirm,
}: AiShareDialogProps) {
  return (
    <Modal visible={isVisible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text style={styles.title}>채팅방에 보낼까요?</Text>
          <Text style={styles.subtitle}>
            {roomName} · {memberCount}명 모두에게 보여요
          </Text>

          <View style={styles.preview}>
            <View style={styles.previewHeader}>
              <AiMark size={12} />
              <Text style={styles.previewAuthor}>{authorName}님이 AI와 정리한 내용</Text>
            </View>
            <EmphasisText text={headline} style={styles.previewBody} />
            {bullets.map((bullet) => (
              <Text key={bullet} style={[styles.previewBody, styles.previewBullet]}>
                · {bullet}
              </Text>
            ))}
            <Pressable
              onPress={onEdit}
              accessibilityRole="button"
              hitSlop={8}
              style={styles.editButton}
            >
              <Text style={styles.editText}>✎ 수정하기</Text>
            </Pressable>
          </View>

          <Text style={styles.note}>보낸 내용도 다음 정리에 반영돼요</Text>

          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              accessibilityRole="button"
              style={[styles.button, styles.cancelButton]}
            >
              <Text style={styles.cancelText}>취소</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              accessibilityRole="button"
              style={[styles.button, styles.confirmButton]}
            >
              <Text style={styles.confirmText}>보내기</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(17,17,19,.35)',
  },
  dialog: {
    paddingTop: 22,
    paddingHorizontal: 18,
    paddingBottom: theme.space.lg,
    borderRadius: 18,
    backgroundColor: theme.color.bg.surface,
    boxShadow: '0 20px 50px rgba(0,0,0,.2)',
  },
  title: { ...theme.typography.title18, textAlign: 'center', color: theme.color.text.primary },
  subtitle: {
    ...theme.typography.caption13,
    marginTop: theme.space.xs,
    textAlign: 'center',
    color: theme.color.text.tertiary,
  },
  preview: {
    marginTop: theme.space.lg,
    paddingVertical: theme.space.md,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: theme.color.brand.primary,
    borderRadius: theme.radius.md,
  },
  previewHeader: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 },
  previewAuthor: { ...theme.typography.small12Medium, color: theme.color.brand.primary },
  previewBody: { ...theme.typography.body14, color: theme.color.text.primary },
  previewBullet: { color: theme.color.text.secondary },
  editButton: { alignSelf: 'flex-end', marginTop: theme.space.sm },
  editText: { ...theme.typography.small12, color: theme.color.text.tertiary },
  note: {
    ...theme.typography.small12,
    marginTop: 10,
    textAlign: 'center',
    color: theme.color.text.placeholder,
  },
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
