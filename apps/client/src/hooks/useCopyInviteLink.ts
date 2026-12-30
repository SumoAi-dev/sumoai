import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useRoomInviteMutation from '@/hooks/mutations/useRoomInviteMutation';
import { useToast } from '@/providers/ToastProvider';
import { copyText } from '@/utils/copyText';
import { toInviteUrl } from '@/utils/toInviteUrl';

// 링크 응답에 대해 보장. 마지막으로 누른 복사의 번호이고, 다른 방 화면과 같이 세야 해서 훅 밖에 둔다.
let latestCopyId = 0;

// 방의 초대 링크를 복사하고, 결과를 토스트로 알려 준다. 새 채팅방 · 방 정보 화면이 같이 쓴다.
function useCopyInviteLink() {
  const roomInvite = useRoomInviteMutation();
  const { showToast } = useToast();

  const copyInviteLink = async (roomId: string) => {
    latestCopyId += 1;
    const copyId = latestCopyId;
    try {
      const invite = await roomInvite.mutateAsync(roomId); // 서버쪽에서 받아옴
      // 이 중간에 다른 응답이 끼여들지 않게 응답에 대해 보장하기
      if (copyId !== latestCopyId) {
        return;
      }
      const isCopied = await copyText(toInviteUrl(invite.inviteCode));
      showToast(isCopied ? '초대 링크를 복사했어요.' : ERROR_MESSAGES.inviteCopyFailed);
    } catch {
      if (copyId === latestCopyId) {
        showToast(ERROR_MESSAGES.inviteCopyFailed);
      }
    }
  };

  return { copyInviteLink, isCopying: roomInvite.isPending };
}

export default useCopyInviteLink;
