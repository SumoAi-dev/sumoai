import { useQuery } from '@tanstack/react-query';
import { getVote, NetworkError } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/providers/AuthProvider';

// 투표 상세. 다른 사람이 투표하면 바로 달라지므로, 화면을 열 때마다 새로 받는다.
function useVoteQuery(voteId: string) {
  const { accessToken, user } = useAuth();

  return useQuery({
    queryKey: queryKeys.votes.detail(user?.id ?? '', voteId),
    queryFn: () => getVote(accessToken, voteId),
    staleTime: 0,
    // 삭제됨 · 권한 없음처럼 서버가 답한 실패는 다시 물어도 같다. 연결이 끊겼을 때만 한 번 더 해 본다.
    retry: (failureCount, error) => error instanceof NetworkError && failureCount < 1,
  });
}

export default useVoteQuery;
