import type { HealthResponse } from '@sumo-ai/shared';
import { apiGet } from './client';

// 요청 함수는 React 없이 쓸 수 있게 둔다. 화면에서는 hooks/queries 의 훅으로 감싸서 쓴다.
export const getHealth = () => apiGet<HealthResponse>('/health');
