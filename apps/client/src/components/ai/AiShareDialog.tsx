import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// 채팅방에 보내기 전 확인 창. 채팅 화면 위에 붙인다.
type AiShareDialogProps = {
  isVisible: boolean;
  roomName: string;
  onCancel: () => void;
  onConfirm: () => void;
};

function AiShareDialog({ isVisible, roomName, onCancel, onConfirm }: AiShareDialogProps) {
  return (
    <Modal visible={isVisible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <Text style={styles.title}>채팅방에 보낼까요?</Text>
          <Text style={styles.caption}>{roomName}</Text>
          <View style={styles.actions}>
            <Pressable onPress={onCancel} accessibilityRole="button" style={[styles.button, styles.cancelButton]}>
              <Text style={styles.cancelText}>취소</Text>
            </Pressable>
            <Pressable onPress={onConfirm} accessibilityRole="button" style={[styles.button, styles.confirmButton]}>
              <Text style={styles.confirmText}>보내기</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 20, backgroundColor: 'rgba(17,17,19,.35)' },
  dialog: { padding: theme.space.xl, borderRadius: 18, backgroundColor: theme.color.bg.surface, gap: theme.space.md },
  title: { ...theme.typography.title18, textAlign: 'center', color: theme.color.text.primary },
  caption: { ...theme.typography.caption13, textAlign: 'center', color: theme.color.text.tertiary },
  actions: { flexDirection: 'row', gap: theme.space.sm, marginTop: theme.space.sm },
  button: { flex: 1, height: 48, borderRadius: theme.radius.md, alignItems: 'center', justifyContent: 'center' },
  cancelButton: { backgroundColor: theme.color.bg.muted },
  confirmButton: { backgroundColor: theme.color.brand.primary },
  cancelText: { ...theme.typography.body15Medium, color: theme.color.text.primary },
  confirmText: { ...theme.typography.body15Medium, color: theme.color.text.onDark },
});

export default AiShareDialog;
