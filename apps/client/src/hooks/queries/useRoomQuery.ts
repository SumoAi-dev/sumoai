import { useQuery } from '@tanstack/react-query';
import { getRoom } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/providers/AuthProvider';

// 방 하나의 제목과 멤버
function useRoomQuery(roomId: string) {
  const { user, accessToken } = useAuth();

  return useQuery({
    queryKey: queryKeys.rooms.detail(user?.id ?? null, roomId),
    queryFn: () => getRoom(roomId, accessToken),
    enabled: accessToken !== null,
    // 그사이 멤버가 바뀌었을 수 있어서 화면을 열 때마다 새로 받는다. 받는 동안은 이전 내용을 보여 준다.
    staleTime: 0,
  });
}

export default useRoomQuery;
