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
  });
}

export default useRoomQuery;
