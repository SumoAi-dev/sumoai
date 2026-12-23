import { useRef, useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import useGoBack from '@/hooks/common/useGoBack';
import { detailReason, toAppError } from '@/lib/appError';
import { useProfile } from '@/providers/ProfileProvider';
import ProfileEditScreen from '@/screens/profile-edit/ProfileEditScreen';

export default function ProfileEditRoute() {
  const { profile, updateNickname } = useProfile();
  const goBack = useGoBack('/my-info');
  const [isSaving, setIsSaving] = useState(false);
  // 저장 실패(인터넷 · 서버) → 위쪽 배너
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  // 서버가 닉네임을 거절한 이유 → 칸 아래 빨간 글씨
  const [nicknameServerError, setNicknameServerError] = useState<string | null>(null);
  // 화면이 다시 그려지기 전에 연달아 눌러도 한 번만 저장하게 막는다.
  // 상태(isSaving)는 다시 그려진 뒤에야 바뀌어서, 아주 빠른 두 번 누르기는 ref 로 막는다.
  const isSavingRef = useRef(false);

  // 저장에 성공해야 내 정보로 돌아간다(한 번만). 실패하면 입력한 닉네임은 그대로 두고 이 화면에 남는다.
  const handleSave = async (nickname: string) => {
    if (isSavingRef.current) {
      return;
    }
    isSavingRef.current = true;
    setIsSaving(true);
    setSaveErrorMessage(null);
    setNicknameServerError(null);
    try {
      await updateNickname(nickname);
      goBack();
    } catch (error) {
      const appError = toAppError(error);
      console.warn('[profile-edit] 닉네임 저장 실패', appError, error);
      // [제안] 시안 없음: 서버도 닉네임을 거절하면 그 이유를 칸 아래에 보여 준다.
      const reason = appError.kind === 'validation' ? detailReason(appError, 'nickname') : null;
      if (reason) {
        setNicknameServerError(reason);
      } else {
        setSaveErrorMessage(ERROR_MESSAGES.profileSaveFailed);
      }
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <ProfileEditScreen
      profile={profile}
      onBackPress={goBack}
      onSave={(nickname) => void handleSave(nickname)}
      isSaving={isSaving}
      saveErrorMessage={saveErrorMessage}
      nicknameServerError={nicknameServerError}
      onNicknameChange={() => setNicknameServerError(null)}
    />
  );
}
