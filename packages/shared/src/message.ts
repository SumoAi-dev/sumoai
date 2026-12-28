// 메시지 조회 API 의 응답 타입과 규칙. client 와 api 가 같이 쓴다.
import type { ChatMessage } from './socket.ts';

// 한 번에 불러오는 메시지 수. limit 을 보내지 않으면 기본값을 쓴다.
export const MESSAGE_PAGE_DEFAULT_LIMIT = 30;
export const MESSAGE_PAGE_MAX_LIMIT = 100;

// GET /rooms/:roomId/messages?before=<메시지 id>&limit=<개수>
// before 가 없으면 가장 최근 메시지부터, 있으면 그 메시지보다 오래된 것부터 준다.
export type MessageListResponse = {
  // 최신 메시지가 맨 앞이다
  messages: ChatMessage[];
  // 더 오래된 메시지를 부를 때 before 에 넣는 값. 더 없으면 null
  nextCursor: string | null;
};
