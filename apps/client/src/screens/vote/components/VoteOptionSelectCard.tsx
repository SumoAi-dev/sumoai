import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

interface VoteOptionSelectCardProps {
  title: string;
  description: string;
  isSelected: boolean;
  onPress: () => void;
}

// 투표 전 화면의 선택지 카드 (라디오 버튼)
function VoteOptionSelectCard({
  title,
  description,
  isSelected,
  onPress,
}: VoteOptionSelectCardProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected }}
      onPress={onPress}
      style={[styles.card, isSelected ? styles.cardSelected : styles.cardDefault]}
    >
      <View style={[styles.radio, isSelected ? styles.radioSelected : styles.radioDefault]} />
      <View style={styles.texts}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
    paddingVertical: 14,
    paddingHorizontal: theme.space.lg,
    borderRadius: theme.radius.md,
  },
  cardSelected: {
    borderWidth: 1.5,
    borderColor: theme.color.brand.primary,
    backgroundColor: theme.color.brand.primarySoft,
  },
  cardDefault: {
    borderWidth: 1,
    borderColor: theme.color.border.default,
    backgroundColor: theme.color.bg.surface,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: theme.radius.full,
  },
  radioSelected: {
    borderWidth: 6,
    borderColor: theme.color.brand.primary,
  },
  radioDefault: {
    borderWidth: 1.5,
    borderColor: theme.color.icon.muted,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  title: {
    ...theme.typography.body16Medium,
    color: theme.color.text.primary,
  },
  description: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
  },
});

export default VoteOptionSelectCard;
