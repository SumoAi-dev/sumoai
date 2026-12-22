import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Icon from '@/components/ai/Icon';
import { theme } from '@/styles/theme';

// 입력창 위 한 줄 AI 칩. 왼쪽 ⌃ 를 누르면 AiSuggestionSheet 로 펼친다.
// 시안: AI 정리 중 (채팅방) · AI 진행 · AI (AI 탭)
export type Chip = { id: string; label: string; onPress: () => void };

type AiChipBarProps = {
  chips: Chip[];
  onExpand: () => void;
};

function AiChipBar({ chips, onExpand }: AiChipBarProps) {
  return (
    <View style={styles.bar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {chips.map((chip) => (
          <Pressable
            key={chip.id}
            onPress={chip.onPress}
            accessibilityRole="button"
            style={styles.chip}
          >
            <Text style={styles.chipText}>{chip.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Pressable
        onPress={onExpand}
        accessibilityRole="button"
        accessibilityLabel="AI 제안 모두 보기"
        style={styles.expandButton}
      >
        <Icon name="chevronUp" color={theme.color.brand.primary} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: theme.color.bg.subtle,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.border.divider,
  },
  row: {
    alignItems: 'center',
    gap: theme.space.sm,
    paddingVertical: theme.space.sm,
    paddingLeft: 42,
    paddingRight: theme.space.lg,
  },
  chip: {
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.brand.primarySoft,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
  },
  chipText: { ...theme.typography.caption13, color: theme.color.brand.primary },
  expandButton: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 42,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.color.bg.subtle,
  },
});

export default AiChipBar;
