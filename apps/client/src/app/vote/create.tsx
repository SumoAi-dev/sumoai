import type { CreateVoteRequest } from '@sumo-ai/shared';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useNow from '@/hooks/common/useNow';
import { useCreateVoteMutation } from '@/hooks/mutations/useVoteMutations';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import VoteCreateScreen from '@/screens/vote/VoteCreateScreen';
import { parseVoteAiDraft } from '@/screens/vote/voteAiDraft';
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
import {
  findVoteMessageId,
  forgetVoteRequest,
  rememberVoteRequest,
  toVoteRequestKey,
} from '@/utils/unconfirmedVoteRequest';

// /vote/create?roomId=1 → 투표 만들기
// itemKey: AI 질문 카드의 「투표로 묻기」로 들어왔을 때 그 질문의 키 (AiQuestion.itemKey)
// topic · options · reason: 그 질문으로 채운 초안 (toVoteAiDraftParams). 없으면 빈 칸에서 시작한다.
export default function VoteCreateRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const { user } = useAuth();
  const now = useNow();
  const params = useLocalSearchParams<{
    roomId?: string;
    itemKey?: string;
    topic?: string;
    options?: string;
    reason?: string;
  }>();
  const chatRoomId = getRouteParam(params.roomId);
  const aiDraft = parseVoteAiDraft({
    topic: getRouteParam(params.topic),
    options: getRouteParam(params.options),
    reason: getRouteParam(params.reason),
  });
  const roomId = toServerRoomId(chatRoomId);
  const createVote = useCreateVoteMutation(roomId);
  // 이 화면에서는 몇 번을 눌러도 같은 번호를 보낸다. 답을 못 받아 다시 눌러도 서버가 투표를 하나만 만든다.
  const messageIdRef = useRef<string | null>(null);

  const handleSubmit = async (draft: VoteDraft) => {
    const content: Omit<CreateVoteRequest, 'clientMessageId'> = {
      topic: draft.topic.trim(),
      options: toOptionInputs(draft.options),
      isMultipleChoice: draft.isMultipleChoice,
      deadline: draft.deadline.toISOString(),
      itemKey: getRouteParam(params.itemKey) ?? null,
      ...(aiDraft && { isAiGenerated: true, reason: aiDraft.reason }),
    };
    // 화면을 나갔다 와서 같은 내용으로 다시 만들면, 성공했다는 답을 못 받은 그 요청의 번호를 이어서 쓴다
    const requestKey = toVoteRequestKey(user?.id ?? '', roomId, content);
    const clientMessageId = messageIdRef.current ?? findVoteMessageId(requestKey) ?? randomUUID();
    messageIdRef.current = clientMessageId;
    // 답을 기다리는 중에 화면을 나갈 수도 있어서 보내기 전에 기억한다
    rememberVoteRequest(requestKey, clientMessageId);
    const body: CreateVoteRequest = { ...content, clientMessageId };
    try {
      const vote = await createVote.mutateAsync(body);
      forgetVoteRequest(clientMessageId);
      rememberDevVoteId(vote.id);
      if (!isSameAsRequest(vote, body)) {
        showToast(
          vote.canEdit
            ? ERROR_MESSAGES.voteAlreadyCreated
            : ERROR_MESSAGES.voteAlreadyCreatedClosed,
        );
      }
      router.replace({
        pathname: '/vote/[voteId]',
        params: chatRoomId ? { voteId: vote.id, roomId: chatRoomId } : { voteId: vote.id },
      });
    } catch (error) {
      const appError = toAppError(error);
      // 이 번호로 만든 투표를 그사이 지웠다. 번호를 버려야 다시 눌렀을 때 새로 만들 수 있다.
      if (appError.code === 'VOTE_DELETED') {
        forgetVoteRequest(clientMessageId);
        messageIdRef.current = null;
      }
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
      aiDraft={aiDraft}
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
