import type { RoomListResponse } from '@sumo-ai/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { leaveRoom } from '@/lib/api';
import { toAppError } from '@/lib/appError';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/providers/AuthProvider';

// 방 나가기. 성공하면 채팅방 목록에서 그 방을 바로 뺀다.
function useLeaveRoomMutation(roomId: string) {
  const queryClient = useQueryClient();
  const { user, accessToken } = useAuth();

  return useMutation({
    // 기본값은 인터넷이 끊기면 다시 연결될 때까지 기다린다. 기다리지 않고 바로 실패를 알린다.
    networkMode: 'always',
    mutationFn: async () => {
      try {
        await leaveRoom(roomId, accessToken);
      } catch (error) {
        // 다른 기기에서 이미 나갔거나, 나갔는데 응답만 받지 못한 경우다. 나간 것으로 본다.
        if (toAppError(error).code !== 'ROOM_NOT_FOUND') {
          throw error;
        }
      }
    },
    onSuccess: () => {
      queryClient.setQueryData<RoomListResponse>(
        queryKeys.rooms.list(user?.id ?? null),
        (current) => current && { rooms: current.rooms.filter((room) => room.id !== roomId) },
      );
      // 나가기 전에 시작한 목록 조회가 이 방을 다시 넣지 않게 새로 받는다
      void queryClient.invalidateQueries({ queryKey: queryKeys.rooms.lists() });
    },
  });
}

export default useLeaveRoomMutation;
