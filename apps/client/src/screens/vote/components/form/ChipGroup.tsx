import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

export interface Chip<Key extends string> {
  key: Key;
  label: string;
}

interface ChipGroupProps<Key extends string> {
  chips: readonly Chip<Key>[];
  // 고른 칩은 검정. 아무것도 안 골랐으면 null
  selectedKey: Key | null;
  onChipPress: (key: Key) => void;
}

// 알약 모양 칩 줄. 마감 빠른 선택 칩, 수정 화면의 연장 칩에 쓴다.
function ChipGroup<Key extends string>({ chips, selectedKey, onChipPress }: ChipGroupProps<Key>) {
  return (
    <View style={styles.row}>
      {chips.map((chip) => {
        const isSelected = chip.key === selectedKey;
        return (
          <Pressable
            key={chip.key}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onChipPress(chip.key)}
            style={[styles.chip, isSelected && styles.chipSelected]}
          >
            <Text style={[styles.label, isSelected && styles.labelSelected]}>{chip.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.color.border.subtle,
    backgroundColor: theme.color.bg.surface,
  },
  chipSelected: {
    borderColor: theme.color.text.primary,
    backgroundColor: theme.color.text.primary,
  },
  label: {
    ...theme.typography.caption13,
    color: theme.color.text.secondary,
  },
  labelSelected: {
    color: theme.color.text.onDark,
  },
});

export default ChipGroup;
