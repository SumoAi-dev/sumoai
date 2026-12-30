import { useQuery } from '@tanstack/react-query';
import { getInvite, NetworkError } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';

// 초대받은 방의 제목과 인원. 로그인하기 전에도 볼 수 있다.
function useInviteQuery(inviteCode: string) {
  return useQuery({
    queryKey: queryKeys.invites.detail(inviteCode),
    queryFn: () => getInvite(inviteCode),
    // 그사이 인원이 바뀌거나 만료됐을 수 있어서 화면을 열 때마다 새로 받는다.
    staleTime: 0,
    // 만료됨 · 없는 코드처럼 서버가 답한 실패는 다시 물어도 같다. 연결이 끊겼을 때만 한 번 더 해 본다.
    retry: (failureCount, error) => error instanceof NetworkError && failureCount < 1,
  });
}

export default useInviteQuery;
