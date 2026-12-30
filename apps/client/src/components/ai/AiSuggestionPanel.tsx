import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@/styles/theme';

// 자판 자리에 열리는 AI 의견 목록. 누르면 그 질문을 AI 에게 묻는다.
// 시안: AI 창 · 추가 의견 (자판 자리에 열림)
export type SuggestionItem = { id: string; label: string; onPress: () => void };

type AiSuggestionPanelProps = { items: SuggestionItem[] };

// 시안의 두벌식 자판 높이. 자판과 바꿔 끼워도 위쪽 화면이 출렁이지 않게 같은 높이로 둔다.
const PANEL_HEIGHT = 284;

function AiSuggestionPanel({ items }: AiSuggestionPanelProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.panel, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
      {items.map((item) => (
        <Pressable
          key={item.id}
          onPress={item.onPress}
          accessibilityRole="button"
          style={styles.item}
        >
          <Text style={styles.label}>{item.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    height: PANEL_HEIGHT,
    gap: theme.space.sm,
    paddingTop: 14,
    paddingHorizontal: theme.space.lg,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.divider,
    backgroundColor: theme.color.bg.surface,
  },
  item: {
    minHeight: 54,
    justifyContent: 'center',
    paddingVertical: theme.space.sm,
    paddingHorizontal: theme.space.lg,
    borderRadius: 14,
    backgroundColor: theme.color.brand.primaryTint,
  },
  label: { ...theme.typography.body15Medium, color: theme.color.brand.primary },
});

export default AiSuggestionPanel;
