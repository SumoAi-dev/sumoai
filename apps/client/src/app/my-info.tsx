import { useRouter } from 'expo-router';
import { useState } from 'react';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { useProfile } from '@/providers/ProfileProvider';
import { useToast } from '@/providers/ToastProvider';
import MyInfoScreen from '@/screens/my-info/MyInfoScreen';
import { MY_INFO_MOCK } from '@/mocks/myInfoMock';

export default function MyInfoRoute() {
  const router = useRouter();
  const { showToast } = useToast();
  const { profile } = useProfile();
  const { signOut, withdraw } = useAuth();
  // 인터넷이 끊겨 로그아웃하지 못했을 때 보여 주는 팝업 (시안: 오류 · 로그아웃 실패)
  const [isLogoutFailedOpen, setIsLogoutFailedOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // 성공하면 로그인 상태가 풀려 _layout 이 로그인 화면으로 보낸다.
  // 서버 오류(5xx)여도 이 기기에서는 로그아웃된다 (AuthProvider.signOut). 인터넷 끊김일 때만 팝업으로 다시 묻는다.
  const handleLogout = async () => {
    if (isLoggingOut) {
      return;
    }
    setIsLoggingOut(true);
    setIsLogoutFailedOpen(false);
    try {
      await signOut();
    } catch (error) {
      console.warn('[my-info] 로그아웃 실패', toAppError(error), error);
      setIsLogoutFailedOpen(true);
    } finally {
      setIsLoggingOut(false);
    }
  };

  // 탈퇴 확인 팝업은 이미 닫힌 뒤라, 실패하면 토스트로 알린다 (시안: 오류 · 탈퇴 실패).
  const handleWithdraw = async () => {
    try {
      await withdraw();
    } catch (error) {
      console.warn('[my-info] 회원 탈퇴 실패', toAppError(error), error);
      showToast(ERROR_MESSAGES.withdrawFailed);
    }
  };

  // API 가 생기면 MY_INFO_MOCK 을 useMyInfoQuery() 결과로 바꾼다.
  return (
    <>
      <MyInfoScreen
        profile={profile}
        myInfo={MY_INFO_MOCK}
        onEditProfilePress={() => router.push('/profile-edit')}
        onTermsPress={() => router.push('/terms')}
        onAdminPress={() => router.push('/report-admin')}
        onLogout={() => void handleLogout()}
        onWithdraw={() => void handleWithdraw()}
        onTabPress={(tab) => {
          if (tab === 'chat') {
            router.dismissTo('/rooms');
          }
        }}
      />
      <ConfirmDialog
        isVisible={isLogoutFailedOpen}
        title={ERROR_MESSAGES.logoutFailedTitle}
        description={ERROR_MESSAGES.logoutFailedDescription}
        cancelLabel="취소"
        confirmLabel="로그아웃"
        onCancel={() => setIsLogoutFailedOpen(false)}
        onConfirm={() => void handleLogout()}
      />
    </>
  );
}
