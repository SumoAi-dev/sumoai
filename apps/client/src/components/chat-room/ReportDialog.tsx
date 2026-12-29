import { REPORT_REASON_LABELS, REPORT_REASONS, type ReportReason } from '@sumo-ai/shared';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

const BACKDROP_COLOR = 'rgba(17, 17, 19, 0.45)';

interface ReportDialogProps {
  // 신고할 메시지. null 이면 창을 닫는다.
  // time 이 없으면(AI 창의 AI 말) 보낸 사람만 보인다.
  target: { author: string; time?: string; text: string } | null;
  isSubmitting?: boolean;
  onCancel: () => void;
  onConfirm: (reason: ReportReason) => void;
}

// 신고 사유를 고른 뒤에만 제출한다. 확인만 하고 닫히던 창을 실제 저장으로 바꾼다.
function ReportDialog({ target, isSubmitting = false, onCancel, onConfirm }: ReportDialogProps) {
  const [reason, setReason] = useState<ReportReason | null>(null);

  const handleConfirm = () => {
    if (!reason || isSubmitting) {
      return;
    }
    onConfirm(reason);
  };

  return (
    <Modal transparent visible={target !== null} animationType="fade" onRequestClose={onCancel}>
      <Pressable accessibilityLabel="닫기" onPress={onCancel} style={styles.backdrop} />
      <View style={styles.center} pointerEvents="box-none">
        <View accessibilityRole="alert" style={styles.dialog}>
          <Text style={styles.title}>신고 사유를 골라 주세요</Text>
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
          <View style={styles.reasons}>
            {REPORT_REASONS.map((item) => {
              const isSelected = reason === item;
              return (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setReason(item)}
                  style={[styles.reason, isSelected && styles.reasonSelected]}
                >
                  <Text style={[styles.reasonText, isSelected && styles.reasonTextSelected]}>
                    {REPORT_REASON_LABELS[item]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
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
              accessibilityState={{ disabled: reason === null || isSubmitting }}
              onPress={handleConfirm}
              style={[styles.button, styles.reportButton, reason === null && styles.reportDisabled]}
            >
              <Text style={styles.reportText}>{isSubmitting ? '보내는 중' : '신고하기'}</Text>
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
  reasons: {
    marginTop: 14,
    gap: 8,
  },
  reason: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: theme.color.bg.neutral,
  },
  reasonSelected: {
    backgroundColor: theme.color.brand.primaryTint,
  },
  reasonText: {
    ...theme.typography.body15,
    color: theme.color.text.primary,
  },
  reasonTextSelected: {
    color: theme.color.brand.primary,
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
  reportDisabled: {
    opacity: 0.45,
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
