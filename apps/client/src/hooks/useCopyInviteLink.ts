import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useRoomInviteMutation from '@/hooks/mutations/useRoomInviteMutation';
import { useToast } from '@/providers/ToastProvider';
import { copyText } from '@/utils/copyText';
import { toInviteUrl } from '@/utils/toInviteUrl';

// 방의 초대 링크를 복사하고, 결과를 토스트로 알려 준다. 새 채팅방 · 방 정보 화면이 같이 쓴다.
function useCopyInviteLink() {
  const roomInvite = useRoomInviteMutation();
  const { showToast } = useToast();

  const copyInviteLink = async (roomId: string) => {
    try {
      const invite = await roomInvite.mutateAsync(roomId);
      const isCopied = await copyText(toInviteUrl(invite.inviteCode));
      showToast(isCopied ? '초대 링크를 복사했어요.' : ERROR_MESSAGES.inviteCopyFailed);
    } catch {
      showToast(ERROR_MESSAGES.inviteCopyFailed);
    }
  };

  return { copyInviteLink, isCopying: roomInvite.isPending };
}

export default useCopyInviteLink;
