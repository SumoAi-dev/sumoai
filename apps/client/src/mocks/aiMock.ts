import type { AiChatLogMessage, AiQuestion } from '@sumo-ai/shared';
import { sampleMessages, type ChatMessage } from '@/mocks/chatRoomMock';

// AI 창 타입과 테스트용 가짜 정리본. 실제 정리본 · 답은 api(/ai) 에서 받는다.
// 12/22 시안부터 요약은 '세 줄'이 전부다. 사람별 요약 · 전체 정리 탭은 없어졌다.

// 아직 안 정한 것. 칩(chip) · 자판 자리 목록(question) · 추가 질문 카드가 같이 쓴다. api 와 같은 타입.
export type OpenItem = AiQuestion;

// DB RoomSummary 와 같은 모양: status 는 SummaryStatus, lines · questions 는 data 안의 칸.
export type Summary = {
  // analyzing: 정리 중 / failed: 새 대화를 정리하지 못함 → AI 창 위에 짧은 알림
  status: 'idle' | 'analyzing' | 'failed';
  // 세 줄 요약. 사람이 '바꾸기'로 고칠 수 있다.
  lines: string[];
  questions: OpenItem[];
};

// DB AiMessage 와 맞춘 종류: user · ai 는 role 이 user · ai 인 text, question · confirm 은 type.
// thinking 만 DB 에 없는 화면 전용 (AI 답을 기다리는 동안).
export type AiChatMessage =
  | { id: string; kind: 'ai'; text: string }
  // AI 가 답하지 못했을 때 남기는 안내. 빨간 말풍선, 복사 · 신고 · 보내기 없음
  | { id: string; kind: 'error'; text: string }
  | { id: string; kind: 'user'; text: string }
  | { id: string; kind: 'thinking' }
  | { id: string; kind: 'question'; openItemId: string }
  // 모두 정해졌을 때: AI 말 + 세 줄 확정 카드
  | { id: string; kind: 'confirm'; text: string };

export const AI_SUMMARY_MOCK: Summary = {
  status: 'idle',
  lines: [
    '1월 셋째 주에 오사카 3박 4일로 가요',
    '유니버설은 1일차, 교토·예산은 미정이에요',
    '항공권은 재영, 사진은 수환이 맡아요',
  ],
  questions: [
    {
      id: 'kuromon',
      itemKey: 'kuromon-time',
      chip: '구로몬 시장은 언제?',
      question: '구로몬 시장은 언제 갈까요?',
      evidence: '민지님은 “첫날 저녁”, 수환님은 “마지막 날 아침”이라고 했어요',
      options: [
        { label: '1일차 저녁', description: '도착하고 바로' },
        { label: '4일차 아침', description: '공항 가기 전에' },
      ],
    },
    {
      id: 'kyoto',
      itemKey: 'kyoto-day',
      chip: '교토 하루 넣을까요?',
      question: '교토를 하루 넣을까요?',
      evidence: '수환님이 “교토 하루는 꼭”이라고 했어요',
      options: [
        { label: '하루 넣기', description: '3일차에 다녀와요' },
        { label: '안 넣기', description: '오사카에만 있어요' },
      ],
    },
    {
      id: 'budget',
      itemKey: 'budget',
      chip: '예산은 얼마로?',
      question: '예산은 1인 얼마로 정할까요?',
      evidence: '지우님이 “예산만 너무 안 높으면”이라고 했어요',
      options: [
        { label: '80만 원 안쪽', description: '항공 · 숙소 · 유니버설 포함' },
        { label: '100만 원 안쪽', description: '쇼핑 · 먹방 여유 있게' },
      ],
    },
  ],
};

// AI 가 읽을 단체방 대화. 내 메시지는 '나'로, AI 진행 표시 줄은 뺀다.
export function toAiChatLog(messages: ChatMessage[]): AiChatLogMessage[] {
  return messages.flatMap((message) => {
    if (message.type === 'member') return [{ author: message.author, text: message.text }];
    if (message.type === 'mine') return [{ author: '나', text: message.text }];
    if (message.type === 'ai') return [{ author: 'AI', text: message.text }];
    return [];
  });
}

// 채팅방 API 가 생기기 전까지 채팅방 예시 메시지를 쓴다.
export const SAMPLE_AI_CHAT_LOG: AiChatLogMessage[] = toAiChatLog(sampleMessages);
