import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// 동그란 이름표. ai: 파랑 'AI' / member: 회색 / me: 검정 (나)
type AvatarProps = {
  label: string;
  tone?: 'ai' | 'member' | 'me';
  size?: number;
};

function Avatar({ label, tone = 'member', size = 30 }: AvatarProps) {
  const isLarge = size >= 48;
  return (
    <View
      style={[
        styles.base,
        styles[tone],
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <Text style={[isLarge ? styles.largeText : styles.text, tone !== 'member' && styles.lightText]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  ai: { backgroundColor: theme.color.brand.primary },
  member: { backgroundColor: theme.color.bg.muted },
  me: { backgroundColor: theme.color.text.primary },
  text: { ...theme.typography.tiny10, color: theme.color.text.primary },
  largeText: { ...theme.typography.body15SemiBold, color: theme.color.text.primary },
  lightText: { color: theme.color.text.onDark },
});

export default Avatar;
