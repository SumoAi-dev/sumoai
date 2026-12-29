import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useNow from '@/hooks/common/useNow';
import {
  useCastBallotMutation,
  useCloseVoteMutation,
  useDeleteVoteMutation,
} from '@/hooks/mutations/useVoteMutations';
import useVoteQuery from '@/hooks/queries/useVoteQuery';
import { toAppError } from '@/lib/appError';
import { useToast } from '@/providers/ToastProvider';
import VoteMessageScreen from '@/screens/vote/components/VoteMessageScreen';
import { getLoadErrorMessage } from '@/screens/vote/voteErrors';
import VoteScreen from '@/screens/vote/VoteScreen';
import { toServerVoteId } from '@/utils/devVoteRoute';
import { getRouteParam } from '@/utils/getRouteParam';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

// /vote/12 → 투표 상세 · 투표하기 · 결과 · 종료
export default function VoteRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const isFocused = useIsFocused();
  const now = useNow();
  const params = useLocalSearchParams<{ voteId: string; roomId?: string }>();
  const voteId = toServerVoteId(params.voteId);
  const { data: vote, error, isFetching, refetch } = useVoteQuery(voteId);
  // 주소에 방 id 가 없으면(링크로 바로 연 경우) 투표가 속한 방으로 돌아간다
  const chatRoomId = getRouteParam(params.roomId) ?? vote?.roomId;
  const chatHref = chatRoomId
    ? ({ pathname: '/rooms/[id]', params: { id: chatRoomId } } as const)
    : '/rooms';

  const castBallot = useCastBallotMutation(voteId);
  const removeVote = useDeleteVoteMutation(voteId);
  const closeVote = useCloseVoteMutation(voteId);
  const loadError = error ? toAppError(error) : null;
  const isGone = loadError?.kind === 'gone';

  // 삭제된 투표를 열었거나, 보는 사이 삭제됐으면 안내하고 돌아간다.
  // 내가 지운 직후에는 아래 handleDelete 가 이미 안내했으니 하지 않는다.
  // 위에 수정 화면이 떠 있으면 그 화면이 안내하므로, 이 화면으로 돌아왔을 때 한다.
  const shouldLeave = isGone && isFocused && !removeVote.isSuccess;
  const hasLeft = useRef(false);
  useEffect(() => {
    if (shouldLeave && !hasLeft.current) {
      hasLeft.current = true;
      showToast(ERROR_MESSAGES.voteDeleted);
      goBackOrReplace('/rooms');
    }
  }, [shouldLeave, showToast]);

  const handleSubmit = async (optionIds: string[]) => {
    try {
      await castBallot.mutateAsync(optionIds);
      return true;
    } catch (submitError) {
      const { code, kind } = toAppError(submitError);
      if (code === 'VOTE_CLOSED') {
        showToast(ERROR_MESSAGES.voteClosed);
      }
      // 마감 · 삭제 · 수정으로 상태가 바뀌어 거절됐으면 최신 투표를 다시 받는다
      if (kind !== 'network' && kind !== 'server') {
        void refetch();
      }
      return false;
    }
  };

  const handleDelete = async () => {
    try {
      await removeVote.mutateAsync();
      showToast('투표를 삭제했어요');
      goBackOrReplace('/rooms');
    } catch (deleteError) {
      const { code, kind } = toAppError(deleteError);
      if (kind === 'gone') {
        void refetch();
        return;
      }
      showToast(
        code === 'NOT_VOTE_CREATOR'
          ? ERROR_MESSAGES.voteNotCreator
          : ERROR_MESSAGES.voteDeleteFailed,
      );
    }
  };

  const handleClose = async () => {
    try {
      await closeVote.mutateAsync();
      router.dismissTo(chatHref);
    } catch (closeError) {
      const { code, kind } = toAppError(closeError);
      // 그사이 이미 마감 · 삭제됐으면 안내 없이 최신 상태로 다시 그린다
      if (code === 'VOTE_CLOSED' || kind === 'gone') {
        void refetch();
        return;
      }
      showToast(ERROR_MESSAGES.voteCloseFailed);
    }
  };

  if (!vote || isGone) {
    return (
      <VoteMessageScreen
        title="투표"
        message={loadError && !isGone && !isFetching ? getLoadErrorMessage(loadError) : null}
        onBackPress={() => goBackOrReplace(chatHref)}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <VoteScreen
      key={vote.id}
      vote={vote}
      now={now}
      isSubmitting={castBallot.isPending}
      hasSubmitFailed={castBallot.isError}
      isDeleting={removeVote.isPending || removeVote.isSuccess}
      onBackPress={() => goBackOrReplace(chatHref)}
      onEditPress={() =>
        router.push({
          pathname: '/vote/edit/[voteId]',
          params: chatRoomId ? { voteId: vote.id, roomId: chatRoomId } : { voteId: vote.id },
        })
      }
      onToChatPress={() => router.dismissTo(chatHref)}
      onSubmit={handleSubmit}
      isClosing={closeVote.isPending}
      onDelete={handleDelete}
      onClose={handleClose}
    />
  );
}
