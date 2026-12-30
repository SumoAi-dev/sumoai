import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ChatIcon from '@/components/ui/icons/ChatIcon';
import PersonIcon from '@/components/ui/icons/PersonIcon';
import { theme } from '@/styles/theme';

export type TabKey = 'chat' | 'me';

interface BottomTabBarProps {
  activeTab: TabKey;
  onTabPress: (tab: TabKey) => void;
}

// 모양만 그린 아래 탭. 탭 화면이 늘어나면 expo-router 의 Tabs 로 옮긴다.
function BottomTabBar({ activeTab, onTabPress }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, theme.space.md) }]}>
      <TabItem
        label="채팅"
        isActive={activeTab === 'chat'}
        onPress={() => onTabPress('chat')}
        renderIcon={(color) => <ChatIcon color={color} />}
      />
      <TabItem
        label="내 정보"
        isActive={activeTab === 'me'}
        onPress={() => onTabPress('me')}
        renderIcon={(color) => <PersonIcon color={color} />}
      />
    </View>
  );
}

interface TabItemProps {
  label: string;
  isActive: boolean;
  onPress: () => void;
  renderIcon: (color: string) => ReactNode;
}

function TabItem({ label, isActive, onPress, renderIcon }: TabItemProps) {
  const color = isActive ? theme.color.text.primary : theme.color.text.placeholder;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: isActive }}
      onPress={onPress}
      style={styles.item}
    >
      {renderIcon(color)}
      <Text style={[isActive ? styles.labelActive : styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    paddingTop: theme.space.sm,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.subtle,
    backgroundColor: theme.color.bg.surface,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  label: {
    ...theme.typography.tiny11,
  },
  labelActive: {
    ...theme.typography.tiny11Medium,
  },
});

export default BottomTabBar;
