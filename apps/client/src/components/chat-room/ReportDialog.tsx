import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

const BACKDROP_COLOR = 'rgba(17, 17, 19, 0.45)';

interface ReportDialogProps {
  // 신고할 메시지. null 이면 창을 닫는다.
  // time 이 없으면(AI 창의 AI 말) 보낸 사람만 보인다.
  target: { author: string; time?: string; text: string } | null;
  onCancel: () => void;
  onConfirm: () => void;
}

// 모달인 이유는, 해당 부분이 따로 주소가 필요하지도 않고, 기능이 한 가지만 있는 것이기 때문에 컴포넌트로 정리함.
function ReportDialog({ target, onCancel, onConfirm }: ReportDialogProps) {
  return (
    <Modal transparent visible={target !== null} animationType="fade" onRequestClose={onCancel}>
      <Pressable accessibilityLabel="닫기" onPress={onCancel} style={styles.backdrop} />
      <View style={styles.center} pointerEvents="box-none">
        <View accessibilityRole="alert" style={styles.dialog}>
          <Text style={styles.title}>이 메시지를 신고할까요?</Text>
          {target && (
            <View style={styles.quote}>
              <Text style={styles.quoteMeta}>
                {target.time ? `${target.author} · ${target.time}` : target.author}
              </Text>
              <Text style={styles.quoteText} numberOfLines={2}>
                {target.text}
              </Text>
            </View>
          )}
          <Text style={styles.description}>
            신고한 메시지는 운영자가 확인해요.{'\n'}신고한 사실은 상대에게 알려지지 않아요.
          </Text>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={[styles.button, styles.cancelButton]}
            >
              <Text style={styles.cancelText}>취소</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onConfirm}
              style={[styles.button, styles.reportButton]}
            >
              <Text style={styles.reportText}>신고하기</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: BACKDROP_COLOR,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  dialog: {
    paddingTop: theme.space.xl,
    paddingHorizontal: 20,
    paddingBottom: 18,
    borderRadius: 18,
    backgroundColor: theme.color.bg.surface,
  },
  title: {
    ...theme.typography.title18,
    textAlign: 'center',
    color: theme.color.text.primary,
  },
  quote: {
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: theme.space.md,
    borderRadius: 10,
    backgroundColor: theme.color.bg.neutral,
  },
  quoteMeta: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
  quoteText: {
    ...theme.typography.caption13,
    color: theme.color.text.secondary,
  },
  description: {
    ...theme.typography.caption13,
    marginTop: theme.space.md,
    textAlign: 'center',
    color: theme.color.text.tertiary,
  },
  actions: {
    flexDirection: 'row',
    gap: theme.space.sm,
    marginTop: 18,
  },
  button: {
    flex: 1,
    height: 48,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: theme.color.bg.muted,
  },
  reportButton: {
    backgroundColor: theme.color.status.error,
  },
  cancelText: {
    ...theme.typography.body15Medium,
    color: theme.color.text.primary,
  },
  reportText: {
    ...theme.typography.body15Medium,
    color: theme.color.text.onDark,
  },
});

export default ReportDialog;
