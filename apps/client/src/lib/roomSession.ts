import type { Decision } from '@/components/ai/decideOpenItem';
import type { ChatRoomMessage } from '@/components/chat-room/chatRoomMessage';
import type { AiChatMessage, Summary } from '@/mocks/aiMock';

// 방을 나갔다 와도 이 앱이 켜져 있는 동안은 대화 · 고른 답을 기억한다.
// ponytail: 화면 메모리만 쓴다. 새로고침 · 앱 재시작 뒤에도 남기려면 DB 채팅 저장이 필요하다.
export type AiRoomSession = {
  messages: AiChatMessage[];
  decisions: Decision[];
  summary: Summary;
  summaryId?: string;
  analyzedCount: number;
  analyzedKey: string;
  announcedQuestions: Summary['questions'] | null;
  nextId: number;
};

const chatByRoom = new Map<string, ChatRoomMessage[]>();
const aiByRoom = new Map<string, AiRoomSession>();

export function loadChatMessages(roomId: string): ChatRoomMessage[] | undefined {
  return chatByRoom.get(roomId);
}

export function saveChatMessages(roomId: string, messages: ChatRoomMessage[]) {
  chatByRoom.set(roomId, messages);
}

export function loadAiRoomSession(roomId: string): AiRoomSession | undefined {
  return aiByRoom.get(roomId);
}

export function saveAiRoomSession(roomId: string, session: AiRoomSession) {
  aiByRoom.set(roomId, session);
}
