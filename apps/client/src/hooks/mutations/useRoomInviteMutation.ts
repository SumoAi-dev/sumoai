import { postRoomInvite } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import { useMutation } from '@tanstack/react-query';

function useRoomInviteMutation() {
  const { accessToken } = useAuth();

  return useMutation({
    networkMode: 'always',
    mutationFn: (roomId: string) => postRoomInvite(roomId, accessToken),
  });
}

export default useRoomInviteMutation;
