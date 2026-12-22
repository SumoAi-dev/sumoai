import { StyleSheet, Text, View } from 'react-native';
import Avatar from '@/components/ui/Avatar';
import { theme } from '@/styles/theme';
import type { VoteParticipant } from '@/screens/vote/voteMock';

interface ParticipantListProps {
  participants: VoteParticipant[];
}

// 참여 현황: 아바타 + "참여" / "대기"
function ParticipantList({ participants }: ParticipantListProps) {
  return (
    <View style={styles.list}>
      {participants.map((participant) => (
        <View key={participant.userId} style={styles.item}>
          <Avatar name={participant.name} hasCheck={participant.hasVoted} />
          <Text style={[styles.status, !participant.hasVoted && styles.statusWaiting]}>
            {participant.hasVoted ? '참여' : '대기'}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
  },
  item: {
    alignItems: 'center',
    gap: theme.space.xs,
  },
  status: {
    ...theme.typography.tiny11,
    color: theme.color.text.primary,
  },
  statusWaiting: {
    color: theme.color.text.placeholder,
  },
});

export default ParticipantList;
