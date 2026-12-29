import { describe, expect, it } from 'vitest';
import {
  clearRoomSessions,
  loadAiRoomSession,
  saveAiRoomSession,
  type AiRoomSession,
} from './roomSession';

const SESSION: AiRoomSession = {
  messages: [{ id: 'me-0', kind: 'user', text: '안녕' }],
  decisions: [{ itemKey: 'dinner', chip: '저녁은 뭘로?', label: '고기' }],
  summary: { status: 'idle', lines: ['저녁: 고기'], questions: [] },
  analyzedCount: 10,
  analyzedKey: 'k',
  announcedQuestions: [],
  nextId: 1,
};

describe('roomSession', () => {
  it('방마다 AI 대화와 고른 답을 기억한다', () => {
    saveAiRoomSession('room-a', SESSION);
    expect(loadAiRoomSession('room-a')?.decisions[0]?.label).toBe('고기');
    expect(loadAiRoomSession('room-b')).toBeUndefined();
  });

  it('비우면 AI 대화를 모두 잊는다', () => {
    saveAiRoomSession('room-a', SESSION);
    expect(loadAiRoomSession('room-a')).toBeDefined();
    clearRoomSessions();
    expect(loadAiRoomSession('room-a')).toBeUndefined();
  });
});
