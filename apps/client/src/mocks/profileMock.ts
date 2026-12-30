import type { LoginProvider } from '@sumo-ai/shared';
import { MEMBER_JAEYOUNG } from '@/mocks/members';

// 프로필 가짜 데이터. 내 정보 · 프로필 수정 화면이 ProfileProvider 를 통해 같이 본다.
export interface Profile {
  id: string;
  nickname: string;
  email: string;
  loginProvider: LoginProvider;
  // 사진이 없으면 null → 동그라미 안에 이름 글자로 보여 준다.
  photoUri: string | null;
}

// TODO(백엔드): 로그인한 사용자 정보를 서버에서 받아오기
export const PROFILE_MOCK: Profile = {
  id: MEMBER_JAEYOUNG.id,
  nickname: MEMBER_JAEYOUNG.name,
  email: 'example@gmail.com',
  loginProvider: 'google',
  photoUri: null,
};
