import { Pressable, StyleSheet, Text, View } from 'react-native';
import AiMark from '@/components/ai/AiMark';
import Card from '@/components/ai/Card';
import Icon from '@/components/ai/Icon';
import { theme } from '@/styles/theme';

// AI 제안을 줄로 펼친 시트. 채팅방 입력창 위('AI 의견')와 AI 탭 입력창 위('추가 의견 N개')에 같이 쓴다.
// 시안: AI 제안 모두 보기 · AI · 추가 의견 펼침
export type SuggestionItem = {
  id: string;
  title: string;
  description: string;
  onPress: () => void;
};

type AiSuggestionSheetProps = {
  title: string;
  items: SuggestionItem[];
  onClose: () => void;
};

function AiSuggestionSheet({ title, items, onClose }: AiSuggestionSheetProps) {
  return (
    <View style={styles.sheet}>
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          <AiMark />
          <Text style={styles.headerText}>{title}</Text>
        </View>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="접기"
          style={styles.closeButton}
        >
          <Icon name="chevronDown" size={14} strokeWidth={2} />
        </Pressable>
      </View>

      <View style={styles.list}>
        {items.map((item) => (
          <Card key={item.id} onPress={item.onPress} style={styles.row}>
            <View style={styles.rowBody}>
              <Text style={styles.rowTitle}>{item.title}</Text>
              <Text style={styles.rowDescription}>{item.description}</Text>
            </View>
            <Text style={styles.rowArrow}>›</Text>
          </Card>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: theme.color.bg.subtle,
    borderTopWidth: 1,
    borderTopColor: theme.color.brand.primaryLine,
    paddingTop: theme.space.sm,
    paddingHorizontal: theme.space.md,
    paddingBottom: 10,
    boxShadow: '0 -8px 24px rgba(17,17,19,.06)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: theme.space.sm,
  },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerText: { ...theme.typography.small12Medium, color: theme.color.brand.primary },
  closeButton: {
    width: 28,
    height: 28,
    borderWidth: 1,
    borderColor: theme.color.border.default,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingVertical: 6,
    paddingHorizontal: theme.space.md,
  },
  rowBody: { flex: 1, minWidth: 0 },
  rowTitle: { ...theme.typography.body14Medium, color: theme.color.brand.primary },
  rowDescription: { ...theme.typography.small12, color: theme.color.text.tertiary, marginTop: 1 },
  rowArrow: { fontSize: 18, color: theme.color.text.placeholder },
});

export default AiSuggestionSheet;
