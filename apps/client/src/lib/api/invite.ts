import type { InvitePreviewResponse, JoinRoomResponse } from '@sumo-ai/shared';
import { apiRequest } from './client';

// 초대 코드 불러오기
export const getInvite = (inviteCode: string) =>
  apiRequest<InvitePreviewResponse>(`/invites/${encodeURIComponent(inviteCode)}`);

// 초대코드 통해서 참여하기
export const postInviteJoin = (inviteCode: string, accessToken: string | null) =>
  apiRequest<JoinRoomResponse>(`/invites/${encodeURIComponent(inviteCode)}/join`, {
    method: 'POST',
    accessToken,
  });
