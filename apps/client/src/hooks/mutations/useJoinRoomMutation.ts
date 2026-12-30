import { postInviteJoin } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/providers/AuthProvider';
import { useMutation, useQueryClient } from '@tanstack/react-query';

function useJoinRoomMutation(inviteCode: string) {
  const queryClient = useQueryClient();
  const { accessToken } = useAuth();

  return useMutation({
    networkMode: 'always',
    mutationFn: () => postInviteJoin(inviteCode, accessToken),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.rooms.lists() });
    },
  });
}

export default useJoinRoomMutation;
