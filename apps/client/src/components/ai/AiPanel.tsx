import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@/styles/theme';

// 채팅방 화면 위에 붙이는 AI 시트 빈 틀.
// 채팅 화면이 열고 닫는다. 투표로 묻기는 투표 화면으로, 보내기는 채팅방 확인 창으로 넘긴다.
export type AiPanelTab = 'ai' | 'summary';

type AiPanelProps = {
  tab: AiPanelTab;
  onChangeTab: (tab: AiPanelTab) => void;
  onClose: () => void;
  onAskVote: () => void;
  onShare: () => void;
};

const TABS: { key: AiPanelTab; label: string }[] = [
  { key: 'ai', label: 'AI' },
  { key: 'summary', label: '요약' },
];

function AiPanel({ tab, onChangeTab, onClose, onAskVote, onShare }: AiPanelProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={styles.dim} onPress={onClose} accessibilityLabel="AI 닫기" />
      <View style={[styles.sheet, { marginTop: insets.top + 40, paddingBottom: Math.max(insets.bottom, theme.space.lg) }]}>
        <View style={styles.handle} />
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
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="닫기" style={styles.closeButton}>
            <Text style={styles.closeText}>닫기</Text>
          </Pressable>
        </View>

        {tab === 'ai' ? (
          <View style={styles.body}>
            <Text style={styles.title}>AI와 의견 나누기</Text>
            <Text style={styles.caption}>대화 내용이 여기에 붙습니다.</Text>
            <Pressable onPress={onAskVote} accessibilityRole="button" style={styles.primaryButton}>
              <Text style={styles.primaryText}>투표로 묻기</Text>
            </Pressable>
            <Pressable onPress={onShare} accessibilityRole="button" style={styles.secondaryButton}>
              <Text style={styles.secondaryText}>채팅방에 보내기</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.body}>
            <Text style={styles.title}>요약</Text>
            <Text style={styles.caption}>정리된 내용이 여기에 붙습니다.</Text>
          </View>
        )}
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
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    marginTop: 10,
    borderRadius: 3,
    backgroundColor: theme.color.border.default,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 20 },
  tabs: { flex: 1, flexDirection: 'row', gap: theme.space.xs, padding: theme.space.xs, backgroundColor: theme.color.bg.muted, borderRadius: theme.radius.sm },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 6 },
  tabActive: { backgroundColor: theme.color.bg.surface },
  tabText: { ...theme.typography.caption13, color: theme.color.text.secondary },
  tabTextActive: { ...theme.typography.caption13Medium, color: theme.color.text.primary },
  closeButton: { paddingHorizontal: theme.space.sm, paddingVertical: theme.space.xs },
  closeText: { ...theme.typography.caption13, color: theme.color.text.tertiary },
  body: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: theme.space.md, paddingHorizontal: theme.space.xl },
  title: { ...theme.typography.title18, color: theme.color.text.primary },
  caption: { ...theme.typography.caption13, color: theme.color.text.tertiary },
  primaryButton: { minWidth: 180, height: 44, borderRadius: theme.radius.md, backgroundColor: theme.color.brand.primary, alignItems: 'center', justifyContent: 'center' },
  primaryText: { ...theme.typography.body14Medium, color: theme.color.text.onDark },
  secondaryButton: { minWidth: 180, height: 44, borderRadius: theme.radius.md, borderWidth: 1, borderColor: theme.color.border.default, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { ...theme.typography.body14Medium, color: theme.color.text.primary },
});

export default AiPanel;
