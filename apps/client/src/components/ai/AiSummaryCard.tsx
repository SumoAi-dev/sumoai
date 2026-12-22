import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AiMark from '@/components/ai/AiMark';
import AiSummaryLines from '@/components/ai/AiSummaryLines';
import { DoubleChevronIcon } from '@/components/icons/Icons';
import { theme } from '@/styles/theme';

// AI 창 맨 위 세 줄 요약. 처음엔 첫 줄만 보이고(접힘), 누르면 세 줄과 '바꾸기'가 펼쳐진다.
// 시안: AI 창 (요약 한 줄로 접힘) / 요약 세 줄 펼침
type AiSummaryCardProps = {
  lines: string[];
  onChangeLine: (index: number, text: string) => void;
};

function AiSummaryCard({ lines, onChangeLine }: AiSummaryCardProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (!isOpen) {
    return (
      <Pressable
        onPress={() => setIsOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="요약 펼치기"
        style={[styles.card, styles.collapsed]}
      >
        <AiMark size={20} />
        <Text style={styles.firstLine} numberOfLines={1}>
          {lines[0]}
        </Text>
        <DoubleChevronIcon direction="down" />
      </Pressable>
    );
  }

  return (
    <View style={[styles.card, styles.expanded]}>
      <View style={styles.body}>
        <View style={styles.markBox}>
          <AiMark size={20} />
        </View>
        <View style={styles.lines}>
          <AiSummaryLines lines={lines} onChangeLine={onChangeLine} />
        </View>
      </View>
      <Pressable
        onPress={() => setIsOpen(false)}
        accessibilityRole="button"
        accessibilityLabel="요약 접기"
        style={styles.collapseButton}
      >
        <DoubleChevronIcon direction="up" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: theme.space.md,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
    borderRadius: theme.radius.md,
    backgroundColor: theme.color.brand.primarySoft,
  },
  collapsed: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  firstLine: { ...theme.typography.body14, flex: 1, minWidth: 0, color: theme.color.text.primary },
  expanded: { paddingTop: theme.space.xs },
  body: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  markBox: { height: 36, justifyContent: 'center' },
  lines: { flex: 1, minWidth: 0 },
  collapseButton: { height: 32, alignItems: 'center', justifyContent: 'center' },
});

export default AiSummaryCard;
