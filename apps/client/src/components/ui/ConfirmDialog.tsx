import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Button from '@/components/ui/Button';
import { theme } from '@/styles/theme';

// 시안 토큰 밖 값: 팝업 뒤 화면을 어둡게 덮는 반투명 검정
const BACKDROP_COLOR = 'rgba(17, 17, 19, 0.4)';

interface ConfirmDialogProps {
  isVisible: boolean;
  // 예) "로그아웃할까요?"
  title: string;
  // 제목 아래 설명. 없으면 제목만 보여 준다.
  description?: string;
  cancelLabel: string;
  confirmLabel: string;
  cancelVariant?: 'outline' | 'muted';
  confirmVariant?: 'dark' | 'danger';
  onCancel: () => void;
  onConfirm: () => void;
}

// "~할까요?" 확인 팝업. 어두운 바깥 · Android 뒤로 버튼은 취소와 같다.
function ConfirmDialog({
  isVisible,
  title,
  description,
  cancelLabel,
  confirmLabel,
  cancelVariant = 'outline',
  confirmVariant = 'dark',
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Modal
      visible={isVisible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.container}>
        {/* 카드 안을 눌렀을 때 닫히지 않도록, 바깥은 카드와 겹치지 않는 형제로 둔다. */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cancelLabel}
          onPress={onCancel}
          style={styles.backdrop}
        />
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {description ? <Text style={styles.description}>{description}</Text> : null}
          <View style={styles.actions}>
            <Button
              label={cancelLabel}
              variant={cancelVariant}
              onPress={onCancel}
              style={styles.action}
            />
            <Button
              label={confirmLabel}
              variant={confirmVariant}
              onPress={onConfirm}
              style={styles.action}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.space.xl,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: BACKDROP_COLOR,
  },
  card: {
    width: '100%',
    maxWidth: 320,
    paddingTop: theme.space.xl,
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 20,
    borderRadius: 14,
    backgroundColor: theme.color.bg.surface,
  },
  title: {
    ...theme.typography.title17,
    color: theme.color.text.primary,
    textAlign: 'center',
  },
  description: {
    ...theme.typography.body14,
    color: theme.color.text.tertiary,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: theme.space.sm,
  },
  action: {
    flex: 1,
  },
});

export default ConfirmDialog;
