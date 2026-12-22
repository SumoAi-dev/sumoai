import { useLocalSearchParams } from 'expo-router';
import VoteEditScreen from '@/screens/vote/VoteEditScreen';
import { VOTE_EDIT_FORM_MOCK } from '@/mocks/voteFormMock';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

// /vote/edit/open → 투표 수정 (투표가 시작된 뒤)
export default function VoteEditRoute() {
  const { voteId } = useLocalSearchParams<{ voteId: string }>();
  const form = VOTE_EDIT_FORM_MOCK;
  const handleBack = () =>
    goBackOrReplace({ pathname: '/vote/[voteId]', params: { voteId: voteId || 'open' } });

  return <VoteEditScreen key={voteId} form={form} onBackPress={handleBack} onSubmit={handleBack} />;
}
