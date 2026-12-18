import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { RoomSummary } from '@/mocks/chatRoomMock';
import { theme } from '@/styles/theme';

interface RoomListItemProps {
  room: RoomSummary;
  // 누른 방의 id 를 넘겨준다
  onPress: (roomId: string) => void;
}

function RoomListItem({ room, onPress }: RoomListItemProps) {
  const hasUnread = room.unreadCount > 0;
  const handlePress = () => onPress(room.id);

  return (
    <Pressable accessibilityRole="button" onPress={handlePress} style={styles.item}>
      <View style={styles.row}>
        <Text style={styles.title} numberOfLines={1}>
          {room.title}
        </Text>
        <Text style={styles.time}>{room.lastMessageAt}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.preview} numberOfLines={1}>
          {room.isFromAi && <Text style={styles.aiLabel}>AI: </Text>}
          {room.lastMessage}
        </Text>
        {hasUnread && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{room.unreadCount}</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    gap: theme.space.sm,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: theme.color.border.divider,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space.sm,
  },
  title: {
    ...theme.typography.body16Medium,
    flexShrink: 1,
    color: theme.color.text.primary,
  },
  time: {
    ...theme.typography.small12,
    color: theme.color.text.placeholder,
  },
  preview: {
    ...theme.typography.body14,
    flexShrink: 1,
    color: theme.color.text.tertiary,
  },
  aiLabel: {
    ...theme.typography.body14Medium,
    color: theme.color.brand.primary,
  },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: theme.color.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    ...theme.typography.tiny11,
    color: theme.color.text.onDark,
  },
});

export default RoomListItem;
