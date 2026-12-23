import useGoBack from '@/hooks/common/useGoBack';
import { useProfile } from '@/providers/ProfileProvider';
import ProfileEditScreen from '@/screens/profile-edit/ProfileEditScreen';

export default function ProfileEditRoute() {
  const { profile, updateNickname } = useProfile();
  const goBack = useGoBack('/my-info');

  // 저장에 성공해야 내 정보로 돌아간다. 실패하면 이 화면에 남는다.
  const handleSave = async (nickname: string) => {
    try {
      await updateNickname(nickname);
      goBack();
    } catch (error) {
      console.warn('[profile-edit] 닉네임 저장 실패', error);
    }
  };

  return (
    <ProfileEditScreen
      profile={profile}
      onBackPress={goBack}
      onSave={(nickname) => void handleSave(nickname)}
    />
  );
}
