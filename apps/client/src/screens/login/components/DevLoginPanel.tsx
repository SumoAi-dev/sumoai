import type { DevUser } from '@sumo-ai/shared';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@/styles/theme';

interface DevLoginPanelProps {
  users: readonly DevUser[];
  onUserPress: (user: DevUser) => void;
}

// 개발 중에만 보이는 "이 사용자로 로그인" 버튼 묶음. 시안에 없는 화면이라 눈에 띄게 점선으로 둘렀다.
function DevLoginPanel({ users, onUserPress }: DevLoginPanelProps) {
  return (
    <View style={styles.panel}>
      <Text style={styles.title}>개발용 로그인</Text>
      <View style={styles.list}>
        {users.map((user) => (
          <Pressable
            key={user.id}
            accessibilityRole="button"
            accessibilityLabel={`${user.nickname || user.id} (으)로 로그인`}
            onPress={() => onUserPress(user)}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
          >
            <Text style={styles.chipLabel}>{user.nickname || `#${user.id}`}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    padding: theme.space.md,
    gap: theme.space.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.color.border.subtle,
    borderRadius: theme.radius.md,
  },
  title: {
    ...theme.typography.small12,
    color: theme.color.text.tertiary,
  },
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space.sm,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: theme.radius.full,
    borderWidth: 1,
    borderColor: theme.color.border.subtle,
  },
  pressed: {
    opacity: 0.6,
  },
  chipLabel: {
    ...theme.typography.caption13,
    color: theme.color.text.primary,
  },
});

export default DevLoginPanel;
