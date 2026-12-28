import { SAMPLE_MEMBERS, type Member } from '@/mocks/members';

// 화면 구성을 보려고 넣어 둔 예시 데이터. API 를 붙이면 지운다.
// 내용은 디자인 시안 4 의 채팅방 화면과 같다.

export interface RoomSummary {
  id: string;
  title: string;
  lastMessageAt: string;
  lastMessage: string;
  isFromAi: boolean;
  unreadCount: number;
}

export type ChatMessage =
  | { id: string; type: 'member'; author: string; time: string; text: string }
  | { id: string; type: 'mine'; text: string }
  | { id: string; type: 'aiStatus'; text: string }
  | { id: string; type: 'ai'; time: string; text: string; actionLabel: string };

export type RoomMember = Member;

const japanTripRoom: RoomSummary = {
  id: 'japan-trip',
  title: '일본 여행 방',
  lastMessageAt: '방금',
  lastMessage: '2일차 일정에 반대 의견이 있어요',
  isFromAi: true,
  unreadCount: 3,
};

// AI 기능 확인용 방. 요약 · 질문 카드 · 답변 · 추천 메시지를 실제 AI 로 시험할 때 쓴다.
const aiTestRoom: RoomSummary = {
  id: 'ai-test',
  title: 'AI 테스트 방 (강릉 여행)',
  lastMessageAt: '방금',
  lastMessage: '수환: 근데 강릉까지 뭐 타고 가? 기차? 차?',
  isFromAi: false,
  unreadCount: 0,
};

export const sampleRooms: RoomSummary[] = [
  aiTestRoom,
  japanTripRoom,
  {
    id: 'movie',
    title: '영화 약속 방',
    lastMessageAt: '1시간 전',
    lastMessage: '민지: 토요일 저녁 7시 괜찮아?',
    isFromAi: false,
    unreadCount: 0,
  },
  {
    id: 'workout',
    title: '주간 운동 루틴 방',
    lastMessageAt: '어제',
    lastMessage: 'A안·B안 시간표 중 골라 주세요',
    isFromAi: true,
    unreadCount: 1,
  },
  {
    id: 'club',
    title: '동아리 아이디어 회의',
    lastMessageAt: '2일 전',
    lastMessage: '지우: 축제 부스 주제 하나 더 생각해 왔어',
    isFromAi: false,
    unreadCount: 0,
  },
];

// 없는 id 로 들어와도 화면이 비지 않게 일본 여행 방을 보여 준다.
export function findSampleRoom(id: string | undefined): RoomSummary {
  return sampleRooms.find((room) => room.id === id) ?? japanTripRoom;
}

export const sampleMessages: ChatMessage[] = [
  {
    id: 'm1',
    type: 'member',
    author: '민지',
    time: '14:02',
    text: '1월 셋째 주에 오사카 3박 4일 어때? 유니버설은 꼭 가고 싶어.',
  },
  {
    id: 'm2',
    type: 'member',
    author: '수환',
    time: '14:04',
    text: '좋아! 난 교토 하루 넣고 싶어. 시장 먹방도.',
  },
  { id: 'm3', type: 'mine', text: '숙소는 난바 쪽이면 이동 편할 듯.' },
  { id: 'm4', type: 'aiStatus', text: 'AI가 일정 관련 내용을 기록하고 있어요' },
  {
    id: 'm5',
    type: 'member',
    author: '지우',
    time: '14:05',
    text: '난 다 좋아. 예산만 너무 안 높으면!',
  },
  {
    id: 'm6',
    type: 'ai',
    time: '14:06',
    text: '대화를 정리해 3박 4일 일정 초안을 만들고, 추가 의견 3개를 붙였어요.',
    actionLabel: '일정 초안 · 추가 의견 보기',
  },
];

// AI 테스트 방의 대화. 잡담을 빼도 10개가 넘어서 방에 들어가면 바로 자동 요약이 돈다.
// 정한 것: 날짜, 예산(10만 원 → 15만 원으로 바뀜), 숙소 예약 담당
// 못 정한 것: 숙소 위치(경포 · 안목), 저녁 메뉴(회 · 고기), 교통편(답 없음)
// 분석에서 빠져야 하는 것: ㅋㅋㅋㅋ, 😂 / 남아야 하는 것: 👍
const aiTestMessages: ChatMessage[] = [
  {
    id: 't1',
    type: 'member',
    author: '민지',
    time: '19:01',
    text: '우리 1월에 강릉 1박 2일 가자! 16일 토요일 출발 어때?',
  },
  { id: 't2', type: 'member', author: '수환', time: '19:02', text: '16일 좋아. 나 그날 비어' },
  { id: 't3', type: 'mine', text: '나도 16~17일 가능해' },
  { id: 't4', type: 'member', author: '지우', time: '19:03', text: '👍' },
  { id: 't5', type: 'member', author: '민지', time: '19:03', text: '그럼 날짜는 16~17일로 확정!' },
  { id: 't6', type: 'member', author: '수환', time: '19:04', text: 'ㅋㅋㅋㅋ' },
  { id: 't7', type: 'member', author: '지우', time: '19:05', text: '예산은 1인 10만 원으로 하자' },
  {
    id: 't8',
    type: 'member',
    author: '민지',
    time: '19:06',
    text: '찾아보니 10만 원은 빠듯해. 1인 15만 원으로 올리자',
  },
  { id: 't9', type: 'member', author: '지우', time: '19:07', text: '오케이 15만 원으로 변경' },
  { id: 't10', type: 'mine', text: '나도 15만 원 찬성' },
  {
    id: 't11',
    type: 'member',
    author: '민지',
    time: '19:08',
    text: '숙소는 경포 쪽이 좋아. 바다가 바로 앞이야',
  },
  {
    id: 't12',
    type: 'member',
    author: '수환',
    time: '19:09',
    text: '난 안목 쪽. 카페거리가 가까워서',
  },
  { id: 't13', type: 'member', author: '지우', time: '19:10', text: '😂' },
  {
    id: 't14',
    type: 'member',
    author: '지우',
    time: '19:10',
    text: '위치 정해지면 숙소 예약은 내가 할게',
  },
  { id: 't15', type: 'member', author: '민지', time: '19:11', text: '저녁은 회 먹자' },
  { id: 't16', type: 'member', author: '수환', time: '19:12', text: '난 회 못 먹어. 고기 먹자' },
  {
    id: 't17',
    type: 'member',
    author: '수환',
    time: '19:13',
    text: '근데 강릉까지 뭐 타고 가? 기차? 차?',
  },
];

// 전용 대화가 없는 방은 일본 여행 대화를 보여 준다.
export function findSampleMessages(roomId: string): ChatMessage[] {
  return roomId === aiTestRoom.id ? aiTestMessages : sampleMessages;
}

export const sampleSuggestions = ['방금 대화 정리하기', '유니버설 날짜 투표로'];

export const sampleMembers: RoomMember[] = SAMPLE_MEMBERS;
