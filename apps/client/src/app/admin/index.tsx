import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ERROR_MESSAGES } from '@/constants/errorMessages';
import { toAppError } from '@/lib/appError';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';
import AdminScreen from '@/screens/admin/AdminScreen';

export default function AdminRoute() {
  const router = useRouter();
  const { signOut } = useAuth();
  const { showToast } = useToast();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // 성공하면 로그인 상태가 풀려 _layout 이 로그인 화면으로 보낸다.
  const handleLogoutPress = async () => {
    if (isLoggingOut) {
      return;
    }
    setIsLoggingOut(true);
    try {
      await signOut();
    } catch (error) {
      console.warn('[admin] 로그아웃 실패', toAppError(error), error);
      showToast(`${ERROR_MESSAGES.logoutFailedTitle}. ${ERROR_MESSAGES.logoutFailedDescription}`);
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <AdminScreen
      onReportsPress={() => router.push('/report-admin')}
      onLogoutPress={() => void handleLogoutPress()}
      isLoggingOut={isLoggingOut}
    />
  );
}
