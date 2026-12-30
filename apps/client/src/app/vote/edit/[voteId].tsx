import { useLocalSearchParams } from 'expo-router';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useNow from '@/hooks/common/useNow';
import { useUpdateVoteMutation } from '@/hooks/mutations/useVoteMutations';
import useVoteQuery from '@/hooks/queries/useVoteQuery';
import { toAppError, type AppError } from '@/lib/appError';
import { useToast } from '@/providers/ToastProvider';
import VoteMessageScreen from '@/screens/vote/components/VoteMessageScreen';
import VoteEditScreen from '@/screens/vote/VoteEditScreen';
import { getLoadErrorMessage, getServerFormErrors } from '@/screens/vote/voteErrors';
import { buildUpdateBody, NO_FORM_ERRORS, type VoteDraft } from '@/screens/vote/voteForm';
import { isVoteClosed } from '@/screens/vote/voteLabels';
import { toServerVoteId } from '@/utils/devVoteRoute';
import { getRouteParam } from '@/utils/getRouteParam';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

function getUpdateErrorMessage({ code, kind }: AppError): string {
  switch (code) {
    case 'VOTE_ALREADY_STARTED':
    case 'OPTION_LOCKED':
      return ERROR_MESSAGES.voteStartedWhileEditing;
    case 'VOTE_CLOSED':
      return ERROR_MESSAGES.voteClosed;
    case 'NOT_VOTE_CREATOR':
      return ERROR_MESSAGES.voteNotCreator;
    default:
      return kind === 'gone' ? ERROR_MESSAGES.voteDeleted : ERROR_MESSAGES.voteUpdateFailed;
  }
}

// /vote/edit/12 → 투표 수정 (만든 사람만, 마감 전에만)
export default function VoteEditRoute() {
  const { showToast } = useToast();
  const now = useNow();
  const params = useLocalSearchParams<{ voteId: string; roomId?: string }>();
  const voteId = toServerVoteId(params.voteId);
  const chatRoomId = getRouteParam(params.roomId);
  const { data: vote, error, isFetching, refetch } = useVoteQuery(voteId);
  const updateVote = useUpdateVoteMutation(voteId);

  const goToDetail = () =>
    goBackOrReplace({
      pathname: '/vote/[voteId]',
      params: chatRoomId ? { voteId, roomId: chatRoomId } : { voteId },
    });

  const handleSubmit = async (draft: VoteDraft) => {
    const body = vote ? buildUpdateBody(vote, draft) : null;
    if (body === null) {
      return NO_FORM_ERRORS;
    }
    try {
      await updateVote.mutateAsync(body);
      goToDetail();
    } catch (updateError) {
      const appError = toAppError(updateError);
      const formErrors = getServerFormErrors(appError);
      if (formErrors) {
        return formErrors;
      }
      showToast(getUpdateErrorMessage(appError));
      // 그사이 누가 투표했거나 마감 · 삭제됐으면 최신 투표를 받아 같은 화면의 잠금을 바꾼다.
      // 입력한 값은 화면이 들고 있어서 새 선택지와 늘린 마감은 남는다.
      if (appError.kind !== 'network' && appError.kind !== 'server') {
        void refetch();
      }
    }
    return NO_FORM_ERRORS;
  };

  const getBlockedMessage = () => {
    if (error && toAppError(error).kind === 'gone') {
      return ERROR_MESSAGES.voteDeleted;
    }
    if (!vote) {
      return error && !isFetching ? getLoadErrorMessage(toAppError(error)) : null;
    }
    return isVoteClosed(vote, now) ? ERROR_MESSAGES.voteClosed : ERROR_MESSAGES.voteNotCreator;
  };

  if (!vote?.canEdit || isVoteClosed(vote, now) || (error && toAppError(error).kind === 'gone')) {
    return (
      <VoteMessageScreen
        title="투표 수정"
        message={getBlockedMessage()}
        onBackPress={goToDetail}
        onRetry={vote ? undefined : () => void refetch()}
      />
    );
  }

  return (
    <VoteEditScreen
      key={vote.id}
      vote={vote}
      now={now}
      isSubmitting={updateVote.isPending}
      onBackPress={goToDetail}
      onSubmit={handleSubmit}
    />
  );
}
