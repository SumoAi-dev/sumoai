import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { theme } from '@/styles/theme';

// 세 줄 요약의 줄 목록. 줄마다 '바꾸기'를 누르면 그 자리에서 입력칸 · 취소 · 저장으로 바뀐다.
// 시안: AI 창 · 요약 세 줄 펼침 / 문장 바꾸는 중 / AI · 모두 정함
type AiSummaryLinesProps = {
  lines: string[];
  onChangeLine: (index: number, text: string) => void;
};

// #dce5fc: 시안의 줄 사이 선 (theme 에 없음)
const LINE_DIVIDER = '#dce5fc';

function AiSummaryLines({ lines, onChangeLine }: AiSummaryLinesProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState('');

  const handleEditPress = (index: number) => {
    setEditingIndex(index);
    setDraft(lines[index] ?? '');
  };

  const handleCancel = () => setEditingIndex(null);

  const handleSave = () => {
    const text = draft.trim();
    if (editingIndex !== null && text !== '' && text !== lines[editingIndex]) {
      onChangeLine(editingIndex, text);
    }
    setEditingIndex(null);
  };

  return (
    <View>
      {lines.map((line, index) => {
        const rowStyle = index > 0 && styles.divider;

        if (index === editingIndex) {
          return (
            <View key={index} style={[rowStyle, styles.editing]}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                onSubmitEditing={handleSave}
                autoFocus
                returnKeyType="done"
                accessibilityLabel={`${index + 1}번째 줄 문장`}
                style={styles.input}
              />
              <View style={styles.editActions}>
                <Pressable
                  onPress={handleCancel}
                  accessibilityRole="button"
                  style={[styles.editButton, styles.cancelButton]}
                >
                  <Text style={styles.cancelText}>취소</Text>
                </Pressable>
                <Pressable
                  onPress={handleSave}
                  accessibilityRole="button"
                  style={[styles.editButton, styles.saveButton]}
                >
                  <Text style={styles.saveText}>저장</Text>
                </Pressable>
              </View>
            </View>
          );
        }

        return (
          <View key={index} style={[rowStyle, styles.row]}>
            <Text style={styles.text} numberOfLines={1}>
              {line}
            </Text>
            <Pressable
              onPress={() => handleEditPress(index)}
              accessibilityRole="button"
              accessibilityLabel={`${index + 1}번째 줄 바꾸기`}
              style={styles.changeButton}
            >
              <Text style={styles.changeText}>바꾸기</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { borderTopWidth: 1, borderTopColor: LINE_DIVIDER },
  row: { flexDirection: 'row', alignItems: 'center' },
  text: {
    ...theme.typography.body14,
    flex: 1,
    minWidth: 0,
    lineHeight: 36,
    color: theme.color.text.primary,
  },
  // 버튼 글자는 줄 끝에 붙고, 누르는 자리는 오른쪽으로 8px 더 넓다 (시안의 margin -8)
  changeButton: {
    height: 36,
    minWidth: 48,
    marginRight: -theme.space.sm,
    paddingHorizontal: theme.space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeText: { ...theme.typography.caption13Medium, color: theme.color.brand.primary },
  editing: { paddingTop: 6, paddingBottom: theme.space.sm, gap: theme.space.sm },
  input: {
    ...theme.typography.body14,
    height: 44,
    paddingVertical: 0,
    paddingHorizontal: theme.space.md,
    borderWidth: 1,
    borderColor: theme.color.brand.primary,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.color.bg.surface,
    color: theme.color.text.primary,
  },
  editActions: { flexDirection: 'row', gap: theme.space.sm },
  editButton: {
    flex: 1,
    height: 44,
    borderRadius: theme.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: theme.color.border.default,
    backgroundColor: theme.color.bg.surface,
  },
  saveButton: { backgroundColor: theme.color.brand.primary },
  cancelText: { ...theme.typography.body14, color: theme.color.text.primary },
  saveText: { ...theme.typography.body14Medium, color: theme.color.text.onDark },
});

export default AiSummaryLines;
