import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ChevronLeftIcon from '@/components/ui/icons/ChevronLeftIcon';
import { theme } from '@/styles/theme';

interface ScreenHeaderProps {
  title: string;
  onBackPress: () => void;
  // 오른쪽 끝에 붙는 버튼 자리 (예: 투표 수정)
  right?: ReactNode;
}

function ScreenHeader({ title, onBackPress, right }: ScreenHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="뒤로"
        onPress={onBackPress}
        style={styles.backButton}
      >
        <ChevronLeftIcon />
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
    paddingTop: 6,
    paddingRight: theme.space.xl,
    paddingBottom: theme.space.md,
    paddingLeft: theme.space.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.border.divider,
  },
  backButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...theme.typography.title17,
    color: theme.color.text.primary,
    marginLeft: theme.space.xs,
    flexShrink: 1,
  },
  right: {
    marginLeft: 'auto',
  },
});

export default ScreenHeader;
