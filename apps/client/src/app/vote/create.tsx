import type { CreateVoteRequest } from '@sumo-ai/shared';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useNow from '@/hooks/common/useNow';
import { useCreateVoteMutation } from '@/hooks/mutations/useVoteMutations';
import { toAppError } from '@/lib/appError';
import { useToast } from '@/providers/ToastProvider';
import VoteCreateScreen from '@/screens/vote/VoteCreateScreen';
import { getServerFormErrors } from '@/screens/vote/voteErrors';
import {
  isSameAsRequest,
  NO_FORM_ERRORS,
  toOptionInputs,
  type VoteDraft,
} from '@/screens/vote/voteForm';
import { rememberDevVoteId, toServerRoomId } from '@/utils/devVoteRoute';
import { getRouteParam } from '@/utils/getRouteParam';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

// /vote/create?roomId=1 → 투표 만들기
// itemKey: AI 질문 카드의 「투표로 묻기」로 들어왔을 때 그 질문의 키 (AiQuestion.itemKey)
export default function VoteCreateRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const now = useNow();
  const params = useLocalSearchParams<{ roomId?: string; itemKey?: string }>();
  const chatRoomId = getRouteParam(params.roomId);
  const createVote = useCreateVoteMutation(toServerRoomId(chatRoomId));
  // 이 화면에서는 몇 번을 눌러도 같은 번호를 보낸다. 답을 못 받아 다시 눌러도 서버가 투표를 하나만 만든다.
  const [clientMessageId] = useState(() => randomUUID());

  const handleSubmit = async (draft: VoteDraft) => {
    const body: CreateVoteRequest = {
      clientMessageId,
      topic: draft.topic.trim(),
      options: toOptionInputs(draft.options),
      isMultipleChoice: draft.isMultipleChoice,
      deadline: draft.deadline.toISOString(),
      itemKey: getRouteParam(params.itemKey) ?? null,
    };
    try {
      const vote = await createVote.mutateAsync(body);
      rememberDevVoteId(vote.id);
      if (!isSameAsRequest(vote, body)) {
        showToast(ERROR_MESSAGES.voteAlreadyCreated);
      }
      router.replace({
        pathname: '/vote/[voteId]',
        params: chatRoomId ? { voteId: vote.id, roomId: chatRoomId } : { voteId: vote.id },
      });
    } catch (error) {
      const appError = toAppError(error);
      const formErrors = getServerFormErrors(appError);
      if (formErrors) {
        return formErrors;
      }
      showToast(
        appError.kind === 'auth' ? ERROR_MESSAGES.sessionExpired : ERROR_MESSAGES.voteCreateFailed,
      );
    }
    return NO_FORM_ERRORS;
  };

  return (
    <VoteCreateScreen
      now={now}
      isSubmitting={createVote.isPending || createVote.isSuccess}
      onBackPress={() =>
        goBackOrReplace(
          chatRoomId ? { pathname: '/rooms/[id]', params: { id: chatRoomId } } : '/rooms/new',
        )
      }
      onSubmit={handleSubmit}
    />
  );
}
