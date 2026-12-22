import { useLocalSearchParams, useRouter } from 'expo-router';
import VoteCreateScreen from '@/screens/vote/VoteCreateScreen';
import { MOCK_NOW, VOTE_CREATE_FORM_MOCK } from '@/mocks/voteFormMock';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

const DEFAULT_ROOM_ID = 'japan-trip';

function getRoomId(roomId: string | string[] | undefined) {
  if (Array.isArray(roomId)) {
    return roomId[0] ?? DEFAULT_ROOM_ID;
  }
  return roomId || DEFAULT_ROOM_ID;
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
      onBackPress={() => goBackOrReplace({ pathname: '/rooms/[id]', params: { id: chatRoomId } })}
      onSubmit={() =>
        router.replace({
          pathname: '/vote/[voteId]',
          params: { voteId: 'open', roomId: chatRoomId },
        })
      }
    />
  );
}
