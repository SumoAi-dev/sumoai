import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

// 채팅방 입력창 위에 붙이는 AI 자리. 채팅 화면이 둔다.
type AiChatRoomSlotProps = {
  onOpenAi: () => void;
};

function AiChatRoomSlot({ onOpenAi }: AiChatRoomSlotProps) {
  return (
    <View style={styles.bar}>
      <Pressable onPress={onOpenAi} accessibilityRole="button" style={styles.button}>
        <Text style={styles.label}>AI 의견</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingVertical: theme.space.sm,
    paddingHorizontal: theme.space.lg,
    backgroundColor: theme.color.bg.subtle,
    borderTopWidth: 1,
    borderTopColor: theme.color.border.divider,
  },
  button: {
    alignSelf: 'flex-start',
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: theme.space.md,
    borderRadius: theme.radius.full,
    backgroundColor: theme.color.brand.primarySoft,
    borderWidth: 1,
    borderColor: theme.color.brand.primaryBorder,
  },
  label: { ...theme.typography.caption13, color: theme.color.brand.primary },
});

export default AiChatRoomSlot;
