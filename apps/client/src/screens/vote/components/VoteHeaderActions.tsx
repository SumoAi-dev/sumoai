import { Pressable, StyleSheet, Text, View } from 'react-native';
import PencilIcon from '@/components/ui/icons/PencilIcon';
import TrashIcon from '@/components/ui/icons/TrashIcon';
import { theme } from '@/styles/theme';

interface VoteHeaderActionsProps {
  canEdit: boolean;
  canDelete: boolean;
  onEditPress: () => void;
  onDeletePress: () => void;
}

// 투표 상세 헤더 오른쪽 위 「수정 | 삭제」. 마감된 내 투표는 「삭제」만 보인다.
function VoteHeaderActions({
  canEdit,
  canDelete,
  onEditPress,
  onDeletePress,
}: VoteHeaderActionsProps) {
  return (
    <View style={styles.row}>
      {canEdit ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="투표 수정하기"
          onPress={onEditPress}
          style={styles.button}
        >
          <PencilIcon />
          <Text style={styles.editLabel}>수정</Text>
        </Pressable>
      ) : null}
      {canEdit && canDelete ? <View style={styles.divider} /> : null}
      {canDelete ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="투표 삭제하기"
          onPress={onDeletePress}
          style={styles.button}
        >
          <TrashIcon />
          <Text style={styles.deleteLabel}>삭제</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
  },
  button: {
    height: 36,
    paddingHorizontal: theme.space.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space.xs,
  },
  divider: {
    width: 1,
    height: 14,
    backgroundColor: theme.color.border.subtle,
  },
  editLabel: {
    ...theme.typography.body14,
    color: theme.color.text.secondary,
  },
  deleteLabel: {
    ...theme.typography.body14,
    color: theme.color.status.error,
  },
});

export default VoteHeaderActions;
