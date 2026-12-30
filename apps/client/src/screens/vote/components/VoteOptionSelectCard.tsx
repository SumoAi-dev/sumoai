import { Pressable, StyleSheet, Text, View } from 'react-native';
import CheckIcon from '@/components/ui/icons/CheckIcon';
import { theme } from '@/styles/theme';

interface VoteOptionSelectCardProps {
  title: string;
  description: string;
  // 여러 개 고르는 투표면 네모 체크박스, 아니면 동그란 라디오 버튼
  isMultiple: boolean;
  isSelected: boolean;
  onPress: () => void;
}

// 투표 전 화면의 선택지 카드
function VoteOptionSelectCard({
  title,
  description,
  isMultiple,
  isSelected,
  onPress,
}: VoteOptionSelectCardProps) {
  return (
    <Pressable
      accessibilityRole={isMultiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: isSelected }}
      onPress={onPress}
      style={[styles.card, isSelected ? styles.cardSelected : styles.cardDefault]}
    >
      {isMultiple ? (
        <View
          style={[styles.checkbox, isSelected ? styles.checkboxSelected : styles.checkboxDefault]}
        >
          {isSelected ? <CheckIcon size={14} color={theme.color.text.onDark} /> : null}
        </View>
      ) : (
        <View style={[styles.radio, isSelected ? styles.radioSelected : styles.radioDefault]} />
      )}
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
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: theme.color.brand.primary,
  },
  checkboxDefault: {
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
