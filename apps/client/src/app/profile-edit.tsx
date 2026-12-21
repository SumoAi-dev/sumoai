import useGoBack from '@/hooks/common/useGoBack';
import { useProfile } from '@/providers/ProfileProvider';
import ProfileEditScreen from '@/screens/profile-edit/ProfileEditScreen';

export default function ProfileEditRoute() {
  const { profile, updateNickname } = useProfile();
  const goBack = useGoBack('/my-info');

  const handleSave = (nickname: string) => {
    updateNickname(nickname);
    goBack();
  };

  return <ProfileEditScreen profile={profile} onBackPress={goBack} onSave={handleSave} />;
}
