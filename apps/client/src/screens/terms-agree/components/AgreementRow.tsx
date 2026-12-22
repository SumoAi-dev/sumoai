import { Pressable, StyleSheet, Text, View } from 'react-native';
import CheckCircle from '@/components/ui/CheckCircle';
import { theme } from '@/styles/theme';

// 글자가 작아서 눌리는 범위만 넓힌다.
const VIEW_HIT_SLOP = { top: 12, bottom: 12, left: 8, right: 8 };

interface AgreementRowProps {
  // "[필수]" 뒤에 붙는 항목 이름. 예) "이용약관 동의"
  label: string;
  isChecked: boolean;
  onToggle: () => void;
  onViewPress: () => void;
}

// 왼쪽은 눌러서 체크, 오른쪽 "보기"는 약관 내용 열기
function AgreementRow({ label, isChecked, onToggle, onViewPress }: AgreementRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isChecked }}
        accessibilityLabel={`[필수] ${label}`}
        onPress={onToggle}
        style={styles.checkArea}
      >
        <CheckCircle isChecked={isChecked} size="sm" />
        <Text style={styles.label}>
          <Text style={styles.required}>[필수]</Text> {label}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${label} 보기`}
        onPress={onViewPress}
        hitSlop={VIEW_HIT_SLOP}
      >
        <Text style={styles.view}>보기</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
  },
  checkArea: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.md,
  },
  label: {
    ...theme.typography.body15,
    flexShrink: 1,
    color: theme.color.text.primary,
  },
  required: {
    ...theme.typography.body15Medium,
    color: theme.color.brand.primary,
  },
  view: {
    ...theme.typography.caption13,
    color: theme.color.text.placeholder,
    textDecorationLine: 'underline',
  },
});

export default AgreementRow;
