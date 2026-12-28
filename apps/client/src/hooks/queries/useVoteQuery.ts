import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { getVote, NetworkError } from '@/lib/api';
import { toAppError } from '@/lib/appError';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/providers/AuthProvider';

const REFETCH_INTERVAL_MS = 10_000;

// 투표 상세. 다른 사람이 투표하면 바로 달라지므로, 화면을 열 때마다 새로 받고 보는 동안에도 계속 새로 받는다.
function useVoteQuery(voteId: string) {
  const { accessToken, user } = useAuth();
  const isFocused = useIsFocused();

  return useQuery({
    queryKey: queryKeys.votes.detail(user?.id ?? '', voteId),
    queryFn: () => getVote(accessToken, voteId),
    staleTime: 0,
    // 서버가 마감됐다고 답할 때까지 새로 받는다. 그래야 마감 직전에 들어온 표까지 센 결과가 남는다.
    // 다른 화면에 가려졌거나 삭제된 투표면 멈춘다.
    refetchInterval: ({ state }) =>
      isFocused &&
      state.data?.status === 'open' &&
      !(state.error && toAppError(state.error).kind === 'gone')
        ? REFETCH_INTERVAL_MS
        : false,
    // 삭제됨 · 권한 없음처럼 서버가 답한 실패는 다시 물어도 같다. 연결이 끊겼을 때만 한 번 더 해 본다.
    retry: (failureCount, error) => error instanceof NetworkError && failureCount < 1,
  });
}

export default useVoteQuery;
