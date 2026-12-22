import { useLocalSearchParams, useRouter } from 'expo-router';
import VoteCreateScreen from '@/screens/vote/VoteCreateScreen';
import { MOCK_NOW, VOTE_CREATE_FORM_MOCK } from '@/mocks/voteFormMock';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

function getRoomId(roomId: string | string[] | undefined) {
  if (Array.isArray(roomId)) {
    return roomId[0] || undefined;
  }
  return roomId || undefined;
}

// /vote/create → AI 가 만든 투표 (안내 박스 · 달력 · 시간 휠은 화면 안에서 펼친다)
export default function VoteCreateRoute() {
  const router = useRouter();
  const { roomId } = useLocalSearchParams<{ roomId?: string }>();
  const chatRoomId = getRoomId(roomId);

  return (
    <VoteCreateScreen
      form={VOTE_CREATE_FORM_MOCK}
      now={MOCK_NOW}
      onBackPress={() =>
        goBackOrReplace(
          chatRoomId ? { pathname: '/rooms/[id]', params: { id: chatRoomId } } : '/rooms/new',
        )
      }
      onSubmit={() =>
        router.replace({
          pathname: '/vote/[voteId]',
          params: chatRoomId ? { voteId: 'open', roomId: chatRoomId } : { voteId: 'open' },
        })
      }
    />
  );
}
