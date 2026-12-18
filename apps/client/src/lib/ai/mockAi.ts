// 가짜 데이터. 모양은 노션 'API 명세 · 1차 MVP' 의 SUM-01 정리본 JSON 을 따르고,
// 시안 4 에 필요한 칸(할 일 · 기타 대화 · 사람별 요약 등)을 덧붙였다.
// API 가 붙으면 packages/shared 의 타입으로 바꾸고 이 파일은 지운다.

export type SummaryStatus = 'idle' | 'analyzing' | 'failed';

export type DecidedItem = { key: string; label: string; value: string };

export type OpenItemOption = { label: string; description: string };

export type OpenItem = {
  id: string;
  label: string;
  chip: string;
  question: string;
  reason: string;
  evidence: string;
  options: OpenItemOption[];
  status: 'open' | 'voting' | 'decided';
  voteId: string | null;
};

export type SummaryRow = { label: string; value: string };

export type MemberSummary = { name: string; messageCount: number; summary: string; isMe: boolean };

export type Summary = {
  version: number;
  status: SummaryStatus;
  analyzedAt: string | null;
  messageCount: number;
  memberCount: number;
  pendingMessageCount: number;
  decided: DecidedItem[];
  open: OpenItem[];
  todos: { member: string; task: string }[];
  others: string[];
  details: SummaryRow[];
  members: MemberSummary[];
};

// AI 탭의 말풍선. text 안의 **굵게** 는 EmphasisText 가 굵게 그린다.
export type AiChatMessage =
  | { id: string; kind: 'ai'; text: string }
  | { id: string; kind: 'me'; text: string }
  | { id: string; kind: 'thinking' }
  | { id: string; kind: 'question'; openItemId: string }
  | { id: string; kind: 'allSet'; text: string };

export const mockSummary: Summary = {
  version: 4,
  status: 'idle',
  analyzedAt: '2026-12-17T05:06:00Z',
  messageCount: 14,
  memberCount: 4,
  pendingMessageCount: 6,
  decided: [
    { key: 'when', label: '언제', value: '1월 셋째 주 · 3박 4일' },
    { key: 'where', label: '어디', value: '오사카' },
    { key: 'universal', label: '유니버설', value: '유니버설 가기' },
  ],
  open: [
    {
      id: 'q1',
      label: '유니버설 날짜',
      chip: '유니버설 날짜 투표로',
      question: '유니버설은 며칠째에 갈까요?',
      reason: '민지님은 금요일, 수환님은 토요일로 갈렸어요',
      evidence: '민지님은 “평일이 덜 붐벼”, 수환님은 “원래 계획대로 토요일”이라고 했어요',
      options: [
        { label: '1일차 금요일', description: '평일이라 덜 붐벼요' },
        { label: '2일차 토요일', description: '원래 계획대로' },
      ],
      status: 'open',
      voteId: null,
    },
    {
      id: 'q2',
      label: '구로몬 시장',
      chip: '구로몬 시장은 언제?',
      question: '구로몬 시장은 언제 갈까요?',
      reason: '저녁엔 닫는 가게가 많아요 · 수환님이 먹방 원해요',
      evidence: '수환님이 “시장 먹방도”라고 했어요',
      options: [
        { label: '2일차 오전', description: '가게가 다 열려 있어요' },
        { label: '3일차 점심', description: '교토 가기 전에 들러요' },
      ],
      status: 'open',
      voteId: null,
    },
    {
      id: 'q3',
      label: '교토 하루',
      chip: '교토 하루 넣을까요?',
      question: '교토를 하루 넣을까요?',
      reason: '수환님은 찬성, 지우님은 예산 걱정이에요',
      evidence: '수환님은 “교토 하루 넣고 싶어”, 지우님은 “예산만 너무 안 높으면”이라고 했어요',
      options: [
        { label: '넣어요', description: '교통비 2만 원 정도 늘어요' },
        { label: '빼요', description: '오사카에만 있어요' },
      ],
      status: 'open',
      voteId: null,
    },
    {
      id: 'q4',
      label: '예산 범위',
      chip: '예산은 얼마로?',
      question: '1인 예산은 얼마로 할까요?',
      reason: '지금 계획이면 1인 약 73만 원이에요',
      evidence: '지우님이 “예산만 너무 안 높으면”이라고 했어요',
      options: [
        { label: '80만 원 안쪽', description: '항공 · 숙소 · 유니버설 포함' },
        { label: '100만 원 안쪽', description: '쇼핑 · 먹방 여유 있게' },
      ],
      status: 'open',
      voteId: null,
    },
  ],
  todos: [
    { member: '재영', task: '항공권 알아보기' },
    { member: '수환', task: '사진 담당' },
  ],
  others: ['지난 MT 사진 공유하기'],
  details: [
    { label: '숙소 후보', value: '난바 쪽 · 재영 추천, 이동이 편해서' },
    { label: '가볼 곳', value: '유니버설 · 구로몬 시장 · 교토 하루' },
    { label: '예산 메모', value: '항공 30만 · 숙소 25만 · 유니버설 12만 원쯤' },
    { label: '걱정', value: '지우 — 예산이 너무 높지 않으면 좋겠어요' },
  ],
  members: [
    { name: '민지', messageCount: 4, summary: '1월 셋째 주 오사카 3박 4일 제안, 유니버설은 꼭', isMe: false },
    { name: '수환', messageCount: 3, summary: '교토 하루 넣기 희망, 사진은 본인이 담당', isMe: false },
    { name: '재영', messageCount: 4, summary: '숙소는 난바 추천, 항공권 알아보기로 함', isMe: true },
    { name: '지우', messageCount: 3, summary: '예산이 걱정, 지난 MT 사진 얘기도 함', isMe: false },
  ],
};

export const emptySummary: Summary = {
  ...mockSummary,
  analyzedAt: null,
  messageCount: 0,
  pendingMessageCount: 0,
  decided: [],
  open: [],
  todos: [],
  others: [],
  details: [],
  members: [],
};

// 모두 정한 뒤의 정리본 (AI · 모두 정함 화면)
export const allSetSummary: Summary = {
  ...mockSummary,
  decided: [
    { key: 'when', label: '언제', value: '1월 셋째 주 · 3박 4일' },
    { key: 'where', label: '어디', value: '오사카 · 교토 하루' },
    { key: 'universal', label: '유니버설', value: '1일차 금요일' },
    { key: 'budget', label: '예산', value: '1인 80만 원 안쪽' },
  ],
  open: [],
};

export const mockAiMessages: AiChatMessage[] = [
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
