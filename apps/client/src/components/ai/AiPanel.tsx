import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from '@/components/ai/Icon';
import { theme } from '@/styles/theme';

// 채팅방 위로 올라오는 AI 시트의 틀: 어두운 배경 · 손잡이 · [AI | 요약] 탭 · 닫기.
// 탭 안 내용은 children 으로 받는다 (AiChatTab · AiSummaryTab).
// 부모 화면을 꽉 채우므로 채팅방 화면 맨 끝에 둔다.
export type AiPanelTab = 'ai' | 'summary';

type AiPanelProps = {
  tab: AiPanelTab;
  onChangeTab: (tab: AiPanelTab) => void;
  onClose: () => void;
  children: ReactNode;
};

const TABS: { key: AiPanelTab; label: string }[] = [
  { key: 'ai', label: 'AI' },
  { key: 'summary', label: '요약' },
];

function AiPanel({ tab, onChangeTab, onClose, children }: AiPanelProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={styles.dim} onPress={onClose} accessibilityLabel="AI 닫기" />
      <View style={[styles.sheet, { marginTop: insets.top + 40 }]}>
        <View style={styles.handleRow}>
          <View style={styles.handle} />
        </View>
        <View style={styles.header}>
          <View style={styles.tabs} accessibilityRole="tablist">
            {TABS.map((item) => {
              const isActive = item.key === tab;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => onChangeTab(item.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  style={[styles.tab, isActive && styles.tabActive]}
                >
                  <Text style={isActive ? styles.tabTextActive : styles.tabText}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="닫기"
            style={styles.closeButton}
          >
            <Icon name="close" size={14} strokeWidth={2.4} />
          </Pressable>
        </View>
        {children}
      </View>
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
  handleRow: { alignItems: 'center', paddingTop: 10, paddingBottom: theme.space.xs },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: theme.color.border.default },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
    paddingHorizontal: 20,
    paddingBottom: 2,
  },
  tabs: {
    flex: 1,
    flexDirection: 'row',
    gap: theme.space.xs,
    padding: theme.space.xs,
    backgroundColor: theme.color.bg.muted,
    borderRadius: theme.radius.sm,
  },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 6 },
  tabActive: { backgroundColor: theme.color.bg.surface },
  tabText: { ...theme.typography.caption13, color: theme.color.text.secondary },
  tabTextActive: { ...theme.typography.caption13Medium, color: theme.color.text.primary },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default AiPanel;
