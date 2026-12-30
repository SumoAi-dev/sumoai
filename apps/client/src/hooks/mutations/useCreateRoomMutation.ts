import { postRoom } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/providers/AuthProvider';
import { useMutation, useQueryClient } from '@tanstack/react-query';

function useCreateRoomMutation() {
  const queryClient = useQueryClient();
  const { accessToken } = useAuth();

  return useMutation({
    networkMode: 'always',
    mutationFn: (title: string) => postRoom(title, accessToken),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.rooms.lists() });
    },
  });
}

export default useCreateRoomMutation;
