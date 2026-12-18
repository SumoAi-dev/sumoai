import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BackIcon, MenuIcon } from '@/components/icons/Icons';
import { theme } from '@/styles/theme';

interface ChatHeaderProps {
  // 제목 자리. 채팅방은 제목 글자, 새 채팅방은 제목 입력칸이 들어간다.
  children: ReactNode;
  onBackPress: () => void;
  // 없으면 ☰ 를 눌러도 아무 일도 없다 (새 채팅방처럼 아직 열 메뉴가 없을 때)
  onMenuPress?: () => void;
}

function ChatHeader({ children, onBackPress, onMenuPress }: ChatHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="뒤로"
        onPress={onBackPress}
        style={styles.iconButton}
      >
        <BackIcon />
      </Pressable>
      <View style={styles.title}>{children}</View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="방 메뉴"
        onPress={onMenuPress}
        style={styles.iconButton}
      >
        <MenuIcon />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 6,
    paddingRight: 12,
    paddingBottom: 12,
    paddingLeft: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.border.divider,
  },
  iconButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    minWidth: 0,
    marginLeft: 4,
  },
});

export default ChatHeader;
