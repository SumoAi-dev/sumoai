import { useLocalSearchParams } from 'expo-router';
import VoteEditScreen from '@/screens/vote/VoteEditScreen';
import { VOTE_EDIT_FORM_MOCK } from '@/screens/vote/voteFormMock';

// /vote/edit/open → 투표 수정 (투표가 시작된 뒤)
export default function VoteEditRoute() {
  const { voteId } = useLocalSearchParams<{ voteId: string }>();
  // API 가 생기면 이 줄을 useVoteQuery(voteId) 결과로 만든 수정 폼으로 바꾼다.
  const form = VOTE_EDIT_FORM_MOCK;

  return <VoteEditScreen key={voteId} form={form} />;
}
