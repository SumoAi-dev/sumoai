import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// xs: 30 (채팅 메시지) · sm: 36 (참여 현황) · lg: 56 (프로필)
type AvatarSize = 'xs' | 'sm' | 'lg';

interface AvatarProps {
  // 사진이 아직 없어서 동그라미 안에 이름 글자를 보여 준다.
  name: string;
  size?: AvatarSize;
  // 오른쪽 아래 파란 체크 점 (투표 참여 표시)
  hasCheck?: boolean;
}

function Avatar({ name, size = 'sm', hasCheck = false }: AvatarProps) {
  return (
    <View style={[styles.circle, sizeStyles[size].circle]}>
      <Text style={sizeStyles[size].name} numberOfLines={1}>
        {name}
      </Text>
      {hasCheck ? <View style={styles.check} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.bg.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 14,
    height: 14,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.brand.primary,
    borderWidth: 2,
    borderColor: theme.color.bg.surface,
  },
});

const sizeStyles = {
  xs: StyleSheet.create({
    circle: { width: 30, height: 30 },
    name: { ...theme.typography.tiny10, color: theme.color.text.primary },
  }),
  sm: StyleSheet.create({
    circle: { width: 36, height: 36 },
    name: { ...theme.typography.tiny11, color: theme.color.text.secondary },
  }),
  lg: StyleSheet.create({
    circle: { width: 56, height: 56 },
    name: { ...theme.typography.body15Medium, color: theme.color.text.secondary },
  }),
} satisfies Record<AvatarSize, unknown>;

export default Avatar;
