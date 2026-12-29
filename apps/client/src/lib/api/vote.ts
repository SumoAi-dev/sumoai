import type { CreateVoteRequest, UpdateVoteRequest, VoteDetailResponse } from '@sumo-ai/shared';
import { apiRequest } from './client';

// 투표 API (명세 28~32). 요청 함수는 React 없이 쓸 수 있게 둔다.

export const getVote = (accessToken: string | null, voteId: string) =>
  apiRequest<VoteDetailResponse>(`/votes/${voteId}`, { accessToken });

export const postVote = (accessToken: string | null, roomId: string, body: CreateVoteRequest) =>
  apiRequest<VoteDetailResponse>(`/rooms/${roomId}/votes`, { method: 'POST', body, accessToken });

// 투표하기 · 선택 바꾸기. 내 표를 optionIds 로 덮어쓴다.
export const putBallot = (accessToken: string | null, voteId: string, optionIds: string[]) =>
  apiRequest<VoteDetailResponse>(`/votes/${voteId}/ballot`, {
    method: 'PUT',
    body: { optionIds },
    accessToken,
  });

export const patchVote = (accessToken: string | null, voteId: string, body: UpdateVoteRequest) =>
  apiRequest<VoteDetailResponse>(`/votes/${voteId}`, { method: 'PATCH', body, accessToken });

// 만든 사람이 마감 시간 전에 직접 마감한다
export const closeVote = (accessToken: string | null, voteId: string) =>
  apiRequest<VoteDetailResponse>(`/votes/${voteId}/close`, { method: 'POST', accessToken });

export const deleteVote = (accessToken: string | null, voteId: string) =>
  apiRequest<void>(`/votes/${voteId}`, { method: 'DELETE', accessToken });
