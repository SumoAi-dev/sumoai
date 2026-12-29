import { useInfiniteQuery } from '@tanstack/react-query';
import { getMessages } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/providers/AuthProvider';

const FIRST_PAGE: string | null = null;

// 방의 지난 메시지. 첫 페이지가 가장 최근이고, fetchNextPage 를 부를 때마다 더 오래된 것을 이어 받는다.
function useMessagesQuery(roomId: string) {
  const { user, accessToken } = useAuth();

  return useInfiniteQuery({
    queryKey: queryKeys.rooms.messages(user?.id ?? null, roomId),
    queryFn: ({ pageParam }) => getMessages(roomId, pageParam, accessToken),
    initialPageParam: FIRST_PAGE,
    // null 이면 더 오래된 메시지가 없다
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    enabled: accessToken !== null,
    // 방에 들어올 때마다 새로 받는다. 나가 있는 동안 온 메시지가 빠지지 않게 한다.
    staleTime: 0,
  });
}

export default useMessagesQuery;
