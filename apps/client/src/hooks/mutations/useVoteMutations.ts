import type { CreateVoteRequest, UpdateVoteRequest, VoteDetailResponse } from '@sumo-ai/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { closeVote, deleteVote, patchVote, postVote, putBallot } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/providers/AuthProvider';

// 서버는 만들기 · 투표하기 · 수정 · 마감에 성공하면 바뀐 투표 전체를 돌려준다.
// 그 값을 바로 상세에 넣어서, 다시 받지 않아도 화면이 새 내용으로 바뀐다.
function useVoteCacheUpdate() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  return async (vote: VoteDetailResponse) => {
    const queryKey = queryKeys.votes.detail(user?.id ?? '', vote.id);
    // 저장하기 전에 출발한 새로고침이 늦게 도착해 방금 저장한 값을 옛 값으로 덮지 않게 멈춘다
    await queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData(queryKey, vote);
    // 투표를 만들거나 마감하면 채팅방에 메시지가 생긴다. 아래에 열려 있는 채팅방이 새로 받게 한다.
    void queryClient.invalidateQueries({
      queryKey: queryKeys.rooms.messages(user?.id ?? null, vote.roomId),
    });
  };
}

export function useCreateVoteMutation(roomId: string) {
  const { accessToken } = useAuth();
  const updateCache = useVoteCacheUpdate();
  return useMutation({
    mutationFn: (body: CreateVoteRequest) => postVote(accessToken, roomId, body),
    onSuccess: updateCache,
  });
}

export function useCastBallotMutation(voteId: string) {
  const { accessToken } = useAuth();
  const updateCache = useVoteCacheUpdate();
  return useMutation({
    mutationFn: (optionIds: string[]) => putBallot(accessToken, voteId, optionIds),
    onSuccess: updateCache,
  });
}

export function useUpdateVoteMutation(voteId: string) {
  const { accessToken } = useAuth();
  const updateCache = useVoteCacheUpdate();
  return useMutation({
    mutationFn: (body: UpdateVoteRequest) => patchVote(accessToken, voteId, body),
    onSuccess: updateCache,
  });
}

export function useCloseVoteMutation(voteId: string) {
  const { accessToken } = useAuth();
  const updateCache = useVoteCacheUpdate();
  return useMutation({
    mutationFn: () => closeVote(accessToken, voteId),
    onSuccess: updateCache,
  });
}

export function useDeleteVoteMutation(voteId: string) {
  const { accessToken } = useAuth();
  return useMutation({ mutationFn: () => deleteVote(accessToken, voteId) });
}
