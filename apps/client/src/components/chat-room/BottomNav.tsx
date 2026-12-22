import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TabChatIcon, TabPersonIcon } from '@/components/icons/Icons';
import { theme } from '@/styles/theme';

// 채팅방 목록 아래 탭 바. 내 정보 화면이 생기면 onMyInfoPress 로 연결한다.
interface BottomNavProps {
  onMyInfoPress?: () => void;
}

function BottomNav({ onMyInfoPress }: BottomNavProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.nav, { paddingBottom: Math.max(insets.bottom, theme.space.sm) }]}>
      <Pressable accessibilityRole="tab" accessibilityState={{ selected: true }} style={styles.tab}>
        <TabChatIcon />
        <Text style={[styles.label, styles.labelActive]}>채팅</Text>
      </Pressable>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: false }}
        onPress={onMyInfoPress}
        style={styles.tab}
      >
        <TabPersonIcon />
        <Text style={styles.label}>내 정보</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: {
    flexDirection: 'row',
    paddingTop: theme.space.sm,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.subtle,
    backgroundColor: theme.color.bg.surface,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  label: {
    ...theme.typography.tiny11,
    color: theme.color.text.placeholder,
  },
  labelActive: {
    ...theme.typography.tiny11Medium,
    color: theme.color.text.primary,
  },
});

export default BottomNav;
