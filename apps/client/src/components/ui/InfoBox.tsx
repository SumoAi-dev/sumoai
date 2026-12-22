import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '@/styles/theme';

interface InfoBoxProps {
  message: string;
  style?: StyleProp<ViewStyle>;
}

function InfoBox({ message, style }: InfoBoxProps) {
  return (
    <View style={[styles.box, style]}>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    paddingVertical: theme.space.md,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: theme.color.bg.subtle,
  },
  message: {
    ...theme.typography.caption13,
    // 시안 안내 박스만 행간 1.6
    lineHeight: 13 * 1.6,
    color: theme.color.text.tertiary,
  },
});

export default InfoBox;
