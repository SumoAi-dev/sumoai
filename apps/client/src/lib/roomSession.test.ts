import { describe, expect, it } from 'vitest';
import {
  loadAiRoomSession,
  loadChatMessages,
  saveAiRoomSession,
  saveChatMessages,
} from './roomSession';

describe('roomSession', () => {
  it('방마다 채팅 메시지를 기억한다', () => {
    saveChatMessages('room-a', [{ id: 'mine-1', type: 'mine', text: '고기' }]);
    expect(loadChatMessages('room-a')).toEqual([{ id: 'mine-1', type: 'mine', text: '고기' }]);
    expect(loadChatMessages('room-b')).toBeUndefined();
  });

  it('방마다 AI 대화와 고른 답을 기억한다', () => {
    saveAiRoomSession('room-a', {
      messages: [{ id: 'me-0', kind: 'user', text: '안녕' }],
      decisions: [{ itemKey: 'dinner', chip: '저녁은 뭘로?', label: '고기' }],
      summary: { status: 'idle', lines: ['저녁: 고기'], questions: [] },
      analyzedCount: 10,
      analyzedKey: 'k',
      announcedQuestions: [],
      nextId: 1,
    });
    expect(loadAiRoomSession('room-a')?.decisions[0]?.label).toBe('고기');
    expect(loadAiRoomSession('room-b')).toBeUndefined();
  });
});
