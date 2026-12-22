// AI 창 가짜 데이터. 채팅방 AI 창과 개발용 미리보기가 같이 본다.
// 12/22 시안부터 요약은 '세 줄'이 전부다. 사람별 요약 · 전체 정리 탭은 없어졌다.

export type OpenItemOption = { label: string; description: string };

// 아직 안 정한 것. 칩(chip) · 자판 자리 목록(question) · 추가 질문 카드가 같이 쓴다.
export type OpenItem = {
  id: string;
  chip: string;
  question: string;
  evidence: string;
  options: OpenItemOption[];
};

export type Summary = {
  // failed: 새 대화를 정리하지 못함 → AI 창 위에 짧은 알림
  status: 'idle' | 'failed';
  // 세 줄 요약. 사람이 '바꾸기'로 고칠 수 있다.
  lines: string[];
  open: OpenItem[];
};

export type AiChatMessage =
  | { id: string; kind: 'ai'; text: string }
  | { id: string; kind: 'me'; text: string }
  | { id: string; kind: 'thinking' }
  | { id: string; kind: 'question'; openItemId: string }
  // 모두 정해졌을 때: AI 말 + 세 줄 확정 카드
  | { id: string; kind: 'allSet'; text: string };

export const AI_SUMMARY_MOCK: Summary = {
  status: 'idle',
  lines: [
    '1월 셋째 주에 오사카 3박 4일로 가요',
    '유니버설은 1일차, 교토·예산은 미정이에요',
    '항공권은 재영, 사진은 수환이 맡아요',
  ],
  open: [
    {
      id: 'kuromon',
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

export const AI_CHAT_MESSAGES_MOCK: AiChatMessage[] = [
  {
    id: 'm1',
    kind: 'ai',
    text: '대화를 정리했어요. 아직 **예산**과 **교토 일정**이 정해지지 않았어요. 어떤 것부터 이야기해 볼까요?',
  },
  { id: 'm2', kind: 'me', text: '예산은 1인 얼마 정도면 될까?' },
  {
    id: 'm3',
    kind: 'ai',
    text: '오사카 3박 4일이면 항공 30만 · 숙소 25만 · 유니버설 12만 원쯤이에요. **1인 80만 원 안쪽**이면 넉넉하고, 교토를 넣어도 교통비 2만 원 정도만 늘어요.',
  },
];
