import { useLocalSearchParams } from 'expo-router';
import VoteEditScreen from '@/screens/vote/VoteEditScreen';
import { VOTE_EDIT_FORM_MOCK } from '@/mocks/voteFormMock';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

function getRoomId(roomId: string | string[] | undefined) {
  if (Array.isArray(roomId)) {
    return roomId[0] || undefined;
  }
  return roomId || undefined;
}

// /vote/edit/open → 투표 수정 (투표가 시작된 뒤)
export default function VoteEditRoute() {
  const { voteId, roomId } = useLocalSearchParams<{ voteId: string; roomId?: string }>();
  const form = VOTE_EDIT_FORM_MOCK;
  const chatRoomId = getRoomId(roomId);
  const handleBack = () =>
    goBackOrReplace({
      pathname: '/vote/[voteId]',
      params: chatRoomId
        ? { voteId: voteId || 'open', roomId: chatRoomId }
        : { voteId: voteId || 'open' },
    });

  return <VoteEditScreen key={voteId} form={form} onBackPress={handleBack} onSubmit={handleBack} />;
}
