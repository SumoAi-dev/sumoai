import { StyleSheet, View } from 'react-native';
import CheckIcon from '@/components/ui/icons/CheckIcon';
import { theme } from '@/styles/theme';

// md: 24 (전체 동의) · sm: 22 (항목)
type CheckCircleSize = 'md' | 'sm';

const CIRCLE_SIZES = { md: 24, sm: 22 } as const satisfies Record<CheckCircleSize, number>;
const MARK_SIZES = { md: 16, sm: 14 } as const satisfies Record<CheckCircleSize, number>;

interface CheckCircleProps {
  isChecked: boolean;
  size?: CheckCircleSize;
}

// 동그란 체크 표시. 꺼져 있어도 옅은 체크가 보이는 게 시안 모양이다 (빈 동그라미가 아니다).
// 누르는 동작은 감싸는 쪽(Pressable)이 맡는다.
function CheckCircle({ isChecked, size = 'md' }: CheckCircleProps) {
  const circleSize = CIRCLE_SIZES[size];

  return (
    <View
      style={[
        styles.circle,
        { width: circleSize, height: circleSize },
        isChecked ? styles.circleOn : styles.circleOff,
      ]}
    >
      <CheckIcon
        size={MARK_SIZES[size]}
        color={isChecked ? theme.color.text.onDark : theme.color.border.default}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: theme.radius.full,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleOn: {
    borderColor: theme.color.brand.primary,
    backgroundColor: theme.color.brand.primary,
  },
  circleOff: {
    borderColor: theme.color.check.offBorder,
    backgroundColor: theme.color.bg.surface,
  },
});

export default CheckCircle;
