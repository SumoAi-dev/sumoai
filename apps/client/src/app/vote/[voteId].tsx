import { useLocalSearchParams, useRouter } from 'expo-router';
import VoteScreen from '@/screens/vote/VoteScreen';
import { getVoteMock } from '@/mocks/voteMock';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

function getRoomId(roomId: string | string[] | undefined) {
  if (Array.isArray(roomId)) {
    return roomId[0] || undefined;
  }
  return roomId || undefined;
}

// /vote/open → 진행 중, /vote/closed → 종료
export default function VoteRoute() {
  const router = useRouter();
  const { voteId, roomId } = useLocalSearchParams<{ voteId: string; roomId?: string }>();
  const vote = getVoteMock(voteId);
  const chatRoomId = getRoomId(roomId);
  const chatHref = chatRoomId
    ? ({ pathname: '/rooms/[id]', params: { id: chatRoomId } } as const)
    : '/rooms';

  return (
    <VoteScreen
      key={vote.id}
      vote={vote}
      onBackPress={() => goBackOrReplace(chatHref)}
      onEditPress={() =>
        router.push({
          pathname: '/vote/edit/[voteId]',
          params: chatRoomId ? { voteId: vote.id, roomId: chatRoomId } : { voteId: vote.id },
        })
      }
      onToChatPress={() => router.dismissTo(chatHref)}
    />
  );
}
