// 화면 확인용 사람 목록. 채팅 · 투표 · AI 가 같은 id 를 쓴다.
export interface Member {
  id: string;
  name: string;
  isMe: boolean;
}

export const MEMBER_JAEYOUNG: Member = { id: 'user-jaeyoung', name: '재영', isMe: true };
export const MEMBER_MINJI: Member = { id: 'user-minji', name: '민지', isMe: false };
export const MEMBER_SUHWAN: Member = { id: 'user-suhwan', name: '수환', isMe: false };
export const MEMBER_JIWOO: Member = { id: 'user-jiwoo', name: '지우', isMe: false };

export const SAMPLE_MEMBERS: Member[] = [
  MEMBER_JAEYOUNG,
  MEMBER_MINJI,
  MEMBER_SUHWAN,
  MEMBER_JIWOO,
];
