import { useLocalSearchParams, useRouter } from 'expo-router';
import VoteScreen from '@/screens/vote/VoteScreen';
import { getVoteMock } from '@/mocks/voteMock';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

const DEFAULT_ROOM_ID = 'japan-trip';

function getRoomId(roomId: string | string[] | undefined) {
  if (Array.isArray(roomId)) {
    return roomId[0] ?? DEFAULT_ROOM_ID;
  }
  return roomId || DEFAULT_ROOM_ID;
}

// /vote/open → 진행 중, /vote/closed → 종료
export default function VoteRoute() {
  const router = useRouter();
  const { voteId, roomId } = useLocalSearchParams<{ voteId: string; roomId?: string }>();
  const vote = getVoteMock(voteId);
  const chatRoomId = getRoomId(roomId);

  const handleBackToChat = () =>
    goBackOrReplace({ pathname: '/rooms/[id]', params: { id: chatRoomId } });

  return (
    <VoteScreen
      key={vote.id}
      vote={vote}
      onBackPress={handleBackToChat}
      onEditPress={() =>
        router.push({
          pathname: '/vote/edit/[voteId]',
          params: { voteId: vote.id, roomId: chatRoomId },
        })
      }
      onToChatPress={handleBackToChat}
    />
  );
}
