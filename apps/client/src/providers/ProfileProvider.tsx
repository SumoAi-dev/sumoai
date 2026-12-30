import type { AuthUser } from '@sumo-ai/shared';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { patchNickname } from '@/lib/api';
import { PROFILE_MOCK, type Profile } from '@/mocks/profileMock';
import { useAuth } from '@/providers/AuthProvider';

interface ProfileContextValue {
  profile: Profile;
  updateNickname: (nickname: string) => Promise<void>;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

interface ProfileProviderProps {
  children: ReactNode;
}

function toProfile(user: AuthUser): Profile {
  return {
    id: user.id,
    nickname: user.nickname,
    email: user.email ?? '',
    loginProvider: user.loginProvider,
    photoUri: user.photoUrl,
  };
}

// 여러 화면이 같은 프로필을 보게 한 곳에 둔다.
// 서버 로그인했으면 서버가 준 사용자 정보를, 가짜 로그인이면 가짜 데이터를 보여 준다.
function ProfileProvider({ children }: ProfileProviderProps) {
  const { user, accessToken, updateUser } = useAuth();
  const [mockProfile, setMockProfile] = useState(PROFILE_MOCK);

  const profile = user ? toProfile(user) : mockProfile;

  const updateNickname = async (nickname: string) => {
    if (accessToken) {
      const result = await patchNickname(accessToken, nickname);
      updateUser(result.user);
      return;
    }
    setMockProfile((current) => ({ ...current, nickname }));
  };

  return <ProfileContext value={{ profile, updateNickname }}>{children}</ProfileContext>;
}

export function useProfile(): ProfileContextValue {
  const value = useContext(ProfileContext);
  if (value === null) {
    throw new Error('useProfile 은 ProfileProvider 안에서만 쓸 수 있다.');
  }
  return value;
}

export default ProfileProvider;
