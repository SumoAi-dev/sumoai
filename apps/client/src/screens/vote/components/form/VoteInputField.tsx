import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import CloseIcon from '@/components/ui/icons/CloseIcon';
import LockIcon from '@/components/ui/icons/LockIcon';
import { FONT_FAMILY, theme } from '@/styles/theme';
import type { VoteFieldTone } from '@/screens/vote/voteForm';

interface VoteInputFieldProps {
  value: string;
  placeholder: string;
  // ai: 연파랑 · new: 흰색 · locked: 회색 + 자물쇠 (입력 안 됨)
  tone: VoteFieldTone;
  onChangeText?: (text: string) => void;
  // 선택지 칸이면 번호 동그라미를 보여 준다. 주제 칸은 넘기지 않는다.
  optionNumber?: number;
  // 넘기면 오른쪽에 × 버튼이 생긴다.
  onDeletePress?: () => void;
  // false 면 × 가 흐려지고 안 눌린다 (선택지 최소 2개).
  canDelete?: boolean;
  maxLength?: number;
  // 입력 규칙에 어긋나면 테두리를 빨갛게 한다. 문구는 칸 아래에 화면이 따로 보여 준다.
  hasError?: boolean;
}

// 투표 만들기 · 수정 화면의 입력칸 (주제, 선택지)
function VoteInputField({
  value,
  placeholder,
  tone,
  onChangeText,
  optionNumber,
  onDeletePress,
  canDelete = true,
  maxLength,
  hasError = false,
}: VoteInputFieldProps) {
  const isLocked = tone === 'locked';

  return (
    <View style={[styles.field, toneStyles[tone], hasError && styles.fieldError]}>
      {optionNumber === undefined ? null : (
        <View style={[styles.number, isLocked && styles.numberLocked]}>
          <Text style={styles.numberLabel}>{optionNumber}</Text>
        </View>
      )}
      <TextInput
        value={value}
        placeholder={placeholder}
        placeholderTextColor={theme.color.text.placeholder}
        onChangeText={onChangeText}
        editable={!isLocked}
        maxLength={maxLength}
        accessibilityLabel={placeholder}
        style={[styles.input, isLocked && styles.inputLocked]}
      />
      {isLocked ? <LockIcon /> : null}
      {!isLocked && onDeletePress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="선택지 지우기"
          accessibilityState={{ disabled: !canDelete }}
          disabled={!canDelete}
          onPress={onDeletePress}
          style={[styles.deleteButton, !canDelete && styles.deleteButtonDisabled]}
        >
          <CloseIcon />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 52,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: theme.radius.md,
  },
  fieldError: {
    borderColor: theme.color.status.error,
  },
  number: {
    width: 22,
    height: 22,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberLocked: {
    backgroundColor: theme.color.text.placeholder,
  },
  numberLabel: {
    ...theme.typography.small12,
    color: theme.color.text.onDark,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    paddingVertical: 0,
    // TextInput 에 lineHeight 를 주면 iOS 에서 글자가 위로 쏠려서 크기와 폰트만 준다.
    fontFamily: FONT_FAMILY.regular,
    fontSize: 15,
    color: theme.color.text.primary,
  },
  inputLocked: {
    color: theme.color.text.secondary,
  },
  deleteButton: {
    width: 28,
    height: 28,
    marginRight: -6,
    borderRadius: theme.radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButtonDisabled: {
    opacity: 0.3,
  },
});

const toneStyles = StyleSheet.create({
  ai: {
    borderColor: theme.color.brand.primaryBorder,
    backgroundColor: theme.color.brand.primarySoft,
  },
  new: {
    borderColor: theme.color.border.default,
    backgroundColor: theme.color.bg.surface,
  },
  locked: {
    borderColor: theme.color.border.subtle,
    backgroundColor: theme.color.bg.neutral,
  },
}) satisfies Record<VoteFieldTone, unknown>;

export default VoteInputField;
