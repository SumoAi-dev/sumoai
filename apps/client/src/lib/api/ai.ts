import type {
  AiReplyRequest,
  AiReplyResponse,
  AiSuggestionsRequest,
  AiSuggestionsResponse,
  AiSummaryRequest,
  AiSummaryResponse,
} from '@sumo-ai/shared';
import { apiRequest } from './client';

// AI 창이 부르는 api. /ai 는 로그인이 필요해서 액세스 토큰을 같이 보낸다.
export const postAiSummary = (body: AiSummaryRequest, accessToken?: string | null) =>
  apiRequest<AiSummaryResponse>('/ai/summary', { method: 'POST', body, accessToken });

export const postAiReply = (body: AiReplyRequest, accessToken?: string | null) =>
  apiRequest<AiReplyResponse>('/ai/reply', { method: 'POST', body, accessToken });

export const postAiSuggestions = (body: AiSuggestionsRequest, accessToken?: string | null) =>
  apiRequest<AiSuggestionsResponse>('/ai/suggestions', { method: 'POST', body, accessToken });
