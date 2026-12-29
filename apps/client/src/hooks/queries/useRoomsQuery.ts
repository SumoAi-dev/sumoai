import { useQuery } from '@tanstack/react-query';
import { getRooms } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/providers/AuthProvider';

// 내 채팅방 목록. 서버 로그인이 아니면(가짜 로그인) 토큰이 없어서 서버에 묻지 않는다.
function useRoomsQuery() {
  const { user, accessToken } = useAuth();

  return useQuery({
    queryKey: queryKeys.rooms.list(user?.id ?? null),
    queryFn: () => getRooms(accessToken),
    enabled: accessToken !== null,
  });
}

export default useRoomsQuery;
