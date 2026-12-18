import { useLocalSearchParams } from 'expo-router';
import VoteScreen from '@/screens/vote/VoteScreen';
import { getVoteMock } from '@/screens/vote/voteMock';

// /vote/open → 진행 중, /vote/closed → 종료
export default function VoteRoute() {
  const { voteId } = useLocalSearchParams<{ voteId: string }>();
  // API 가 생기면 이 줄을 useVoteQuery(voteId) 결과로 바꾼다.
  const vote = getVoteMock(voteId);

  // 주소가 바뀌면 화면 안 상태(고른 선택지 등)를 처음부터 다시 시작한다.
  return <VoteScreen key={vote.id} vote={vote} />;
}
