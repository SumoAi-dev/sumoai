// 내 정보 화면 가짜 데이터. API 가 생기면
// 1) 아래 타입을 @sumo-ai/shared 의 응답 타입으로 옮기고
// 2) app/my-info.tsx 에서 MY_INFO_MOCK 대신 useMyInfoQuery() 결과를 넘기면 된다.

export type LoginProvider = 'google';

export type NotificationKey = 'message' | 'ai' | 'vote';

export interface NotificationSetting {
  key: NotificationKey;
  title: string;
  // 설명이 없는 항목은 null (예: 새 메시지)
  description: string | null;
  isEnabled: boolean;
}

export interface MyInfo {
  name: string;
  email: string;
  loginProvider: LoginProvider;
  notificationSettings: NotificationSetting[];
}

export const MY_INFO_MOCK: MyInfo = {
  name: '재영',
  email: 'example@gmail.com',
  loginProvider: 'google',
  notificationSettings: [
    { key: 'message', title: '새 메시지', description: null, isEnabled: true },
    { key: 'ai', title: 'AI', description: '정리 완료 · 내 응답이 필요할 때', isEnabled: true },
    { key: 'vote', title: '투표', description: '새 투표 · 마감 1시간 전', isEnabled: true },
  ],
};
