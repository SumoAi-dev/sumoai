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

export interface RoomMember {
  id: string;
  name: string;
  isMe: boolean;
}

const japanTripRoom: RoomSummary = {
  id: 'japan-trip',
  title: '일본 여행 방',
  lastMessageAt: '방금',
  lastMessage: '2일차 일정에 반대 의견이 있어요',
  isFromAi: true,
  unreadCount: 3,
};

export const sampleRooms: RoomSummary[] = [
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

export const sampleSuggestions = ['방금 대화 정리하기', '유니버설 날짜 투표로'];

export const sampleMembers: RoomMember[] = [
  { id: 'u1', name: '재영', isMe: true },
  { id: 'u2', name: '민지', isMe: false },
  { id: 'u3', name: '수환', isMe: false },
  { id: 'u4', name: '지우', isMe: false },
];
