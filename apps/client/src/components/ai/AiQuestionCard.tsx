import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import BallotIcon from '@/components/ui/icons/BallotIcon';
import type { OpenItem } from '@/mocks/aiMock';
import { theme } from '@/styles/theme';

// AI 가 묻는 추가 질문 카드: 선택지 · 투표로 묻기 · 넘기기 (시안: AI · 추가 질문 카드)
type AiQuestionCardProps = {
  item: OpenItem;
  position: number;
  total: number;
  onAnswer: (optionIndex: number) => void;
  onAskVote: () => void;
  onSkip: () => void;
};

function AiQuestionCard({
  item,
  position,
  total,
  onAnswer,
  onAskVote,
  onSkip,
}: AiQuestionCardProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const isLocked = selectedIndex !== null;

  const handleSelect = (index: number) => {
    if (selectedIndex !== null) return;
    setSelectedIndex(index);
    onAnswer(index);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.progress}>
          정할 게 {total}개 남았어요 · {position} / {total}
        </Text>
        <Text style={styles.hint}>결정은 여러분이 해요</Text>
      </View>
      <Text style={styles.question}>{item.question}</Text>
      <Text style={styles.evidence}>근거 · {item.evidence}</Text>
      {item.hasNoVotes && <Text style={styles.noVotes}>아무도 투표하지 않았어요</Text>}

      {item.options.map((option, index) => {
        const isSelected = index === selectedIndex;
        return (
          <Pressable
            key={option.label}
            onPress={() => handleSelect(index)}
            disabled={isLocked}
            accessibilityRole="radio"
            accessibilityState={{ checked: isSelected, disabled: isLocked }}
            style={[styles.option, isSelected && styles.optionSelected]}
          >
            <View style={[styles.radio, isSelected && styles.radioSelected]}>
              {isSelected && <View style={styles.radioDot} />}
            </View>
            <View style={styles.optionBody}>
              <Text style={styles.optionLabel}>{option.label}</Text>
              <Text style={styles.optionDescription}>{option.description}</Text>
            </View>
          </Pressable>
        );
      })}

      <View style={styles.actions}>
        <Pressable
          onPress={onAskVote}
          disabled={isLocked}
          accessibilityRole="button"
          accessibilityState={{ disabled: isLocked }}
          style={styles.voteButton}
        >
          <BallotIcon size={14} color={theme.color.text.onDark} />
          <Text style={styles.voteText}>투표로 묻기</Text>
        </Pressable>
        <Pressable
          onPress={onSkip}
          disabled={isLocked}
          accessibilityRole="button"
          accessibilityState={{ disabled: isLocked }}
          style={styles.skipButton}
        >
          <Text style={styles.skipText}>넘기기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: theme.space.md,
    gap: theme.space.sm,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 14,
    borderBottomLeftRadius: 14,
    borderBottomRightRadius: 14,
    backgroundColor: theme.color.brand.primarySoft,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: theme.space.sm },
  progress: { ...theme.typography.small12Medium, color: theme.color.brand.primary },
  hint: { ...theme.typography.small12, color: theme.color.text.placeholder },
  question: { ...theme.typography.body15SemiBold, color: theme.color.text.primary },
  evidence: {
    ...theme.typography.small12,
    color: theme.color.text.secondary,
    paddingVertical: 6,
    paddingHorizontal: theme.space.sm,
    borderRadius: 6,
    backgroundColor: theme.color.bg.surface,
  },
  noVotes: {
    ...theme.typography.small12,
    color: theme.color.text.secondary,
    paddingHorizontal: theme.space.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: theme.space.md,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    borderRadius: 10,
    backgroundColor: theme.color.bg.surface,
  },
  optionSelected: { borderColor: theme.color.brand.primary },
  // #9DB2F2: 시안의 빈 라디오 테두리 (theme 에 없음)
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#9DB2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: theme.color.brand.primary },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.color.brand.primary },
  optionBody: { flex: 1, minWidth: 0 },
  optionLabel: { ...theme.typography.body14Medium, color: theme.color.text.primary },
  optionDescription: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
    marginTop: 1,
  },
  actions: { flexDirection: 'row', gap: theme.space.sm, marginTop: 2 },
  voteButton: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    height: 36,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voteText: { ...theme.typography.caption13Medium, color: theme.color.text.onDark },
  skipButton: {
    width: 76,
    height: 36,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    backgroundColor: theme.color.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipText: { ...theme.typography.caption13, color: theme.color.text.secondary },
});

export default AiQuestionCard;
