import { createContext, useContext, useState, type ReactNode } from 'react';
import { PROFILE_MOCK, type Profile } from '@/screens/my-info/profileMock';

interface ProfileContextValue {
  profile: Profile;
  updateNickname: (nickname: string) => void;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

interface ProfileProviderProps {
  children: ReactNode;
}

// 여러 화면이 같은 프로필을 보게 한 곳에 둔다. 앱을 다시 켜면 처음 값으로 돌아간다.
function ProfileProvider({ children }: ProfileProviderProps) {
  const [profile, setProfile] = useState(PROFILE_MOCK);

  const updateNickname = (nickname: string) => {
    // TODO(백엔드): 바뀐 닉네임을 서버에 저장하기
    setProfile((current) => ({ ...current, nickname }));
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
