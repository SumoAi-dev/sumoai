import type {
  AiReplyRequest,
  AiReplyResponse,
  AiSuggestionsRequest,
  AiSuggestionsResponse,
  AiSummaryRequest,
  AiSummaryResponse,
} from '@sumo-ai/shared';
import { apiRequest } from './client';

// AI 창이 부르는 api. 토큰이 있으면 같이 보낸다. /ai 는 아직 로그인 필수가 아니다.
export const postAiSummary = (body: AiSummaryRequest, accessToken?: string | null) =>
  apiRequest<AiSummaryResponse>('/ai/summary', { method: 'POST', body, accessToken });

export const postAiReply = (body: AiReplyRequest, accessToken?: string | null) =>
  apiRequest<AiReplyResponse>('/ai/reply', { method: 'POST', body, accessToken });

export const postAiSuggestions = (body: AiSuggestionsRequest, accessToken?: string | null) =>
  apiRequest<AiSuggestionsResponse>('/ai/suggestions', { method: 'POST', body, accessToken });
