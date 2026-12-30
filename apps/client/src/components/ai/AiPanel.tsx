import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CloseIcon } from '@/components/icons/Icons';
import { theme } from '@/styles/theme';

// 채팅방 위로 올라오는 AI 시트의 틀: 어두운 배경 · 손잡이 · 닫기.
// 12/22 시안부터 [AI | 요약] 탭은 없다. 요약은 시트 맨 위 세 줄 카드로 들어갔다.
// 부모 화면을 꽉 채우므로 채팅방 화면 맨 끝에 둔다.
type AiPanelProps = {
  onClose: () => void;
  children: ReactNode;
};

function AiPanel({ onClose, children }: AiPanelProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={styles.dim} onPress={onClose} accessibilityLabel="AI 닫기" />
      {/* 자판이 올라오면 시트가 자판 위까지 줄어든다 (시안: 문장 바꾸는 중 · 메시지 입력 중) */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.sheet, { marginTop: insets.top + 40 }]}
      >
        <View style={styles.header}>
          <View style={styles.handle} />
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="닫기"
            style={styles.closeButton}
          >
            <CloseIcon size={14} />
          </Pressable>
        </View>
        {children}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  dim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(17,17,19,.35)' },
  sheet: {
    flex: 1,
    backgroundColor: theme.color.bg.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  header: { height: 44 },
  handle: {
    position: 'absolute',
    top: 10,
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: theme.color.border.default,
  },
  closeButton: {
    position: 'absolute',
    top: 8,
    right: 20,
    width: 32,
    height: 32,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AiPanel;
