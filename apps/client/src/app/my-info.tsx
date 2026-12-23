import { useRouter } from 'expo-router';
import { useAuth } from '@/providers/AuthProvider';
import { useProfile } from '@/providers/ProfileProvider';
import MyInfoScreen from '@/screens/my-info/MyInfoScreen';
import { MY_INFO_MOCK } from '@/mocks/myInfoMock';

export default function MyInfoRoute() {
  const router = useRouter();
  const { profile } = useProfile();
  const { signOut, withdraw } = useAuth();

  // API 가 생기면 MY_INFO_MOCK 을 useMyInfoQuery() 결과로 바꾼다.
  return (
    <MyInfoScreen
      profile={profile}
      myInfo={MY_INFO_MOCK}
      onEditProfilePress={() => router.push('/profile-edit')}
      onTermsPress={() => router.push('/terms')}
      onLogout={() => void signOut()}
      onWithdraw={() => {
        withdraw().catch((error: unknown) => {
          console.warn('[my-info] 회원 탈퇴 실패', error);
        });
      }}
      onTabPress={(tab) => {
        if (tab === 'chat') {
          router.dismissTo('/rooms');
        }
      }}
    />
  );
}
