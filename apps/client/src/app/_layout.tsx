import {
  IBMPlexSansKR_400Regular,
  IBMPlexSansKR_500Medium,
  IBMPlexSansKR_600SemiBold,
  useFonts,
} from '@expo-google-fonts/ibm-plex-sans-kr';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AppProviders from '@/providers/AppProviders';
import { useAuth } from '@/providers/AuthProvider';
import SessionRestoreScreen from '@/screens/session-restore/SessionRestoreScreen';

// 로그인 여부에 따라 보여 줄 수 있는 화면 묶음을 바꾼다.
// - 로그인 전: 로그인 · 회원가입 · 약관 동의 화면만 열린다. 로그인 후 화면으로 가려 하면 로그인 화면으로 보낸다.
// - 로그인 후: 로그인 전 묶음이 통째로 사라져서, 뒤로 가기로 로그인 화면에 돌아갈 수 없다.
//   로그인 화면으로 가려 하면 첫 화면으로 보낸다.
// - 로그인 후 화면은 일반 사용자용과 관리자용으로 나뉜다. 서로의 화면으로 가려 하면 첫 화면으로 보낸다.
// - 묶지 않은 화면(terms 등)은 로그인 전후 모두 열린다.
function RootStack() {
  const { restoreStatus, retryRestore, isLoggedIn, isAdmin } = useAuth();
  const homeOrLogin = isLoggedIn ? 'index' : 'login';

  // 저장된 로그인을 확인하기 전에 그리면 로그인 화면이 잠깐 보였다가 바뀐다
  if (restoreStatus !== 'done') {
    return <SessionRestoreScreen hasFailed={restoreStatus === 'failed'} onRetry={retryRestore} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* redirectTo 가 없으면 막힌 화면으로 이동할 때 아무 일도 일어나지 않는다. */}
      <Stack.Protected guard={!isLoggedIn} redirectTo="index">
        <Stack.Screen name="login" />
        <Stack.Screen name="signup/index" />
        <Stack.Screen name="signup/code" />
        <Stack.Screen name="terms-agree" />
        <Stack.Screen name="terms-agree/service" />
        <Stack.Screen name="terms-agree/privacy" />
        <Stack.Screen name="terms-agree/ai" />
      </Stack.Protected>
      <Stack.Protected guard={isLoggedIn} redirectTo="login">
        <Stack.Screen name="index" />
      </Stack.Protected>
      <Stack.Protected guard={isLoggedIn && !isAdmin} redirectTo={homeOrLogin}>
        <Stack.Screen name="rooms/index" />
        <Stack.Screen name="rooms/new" />
        <Stack.Screen name="rooms/[id]" />
        <Stack.Screen name="my-info" />
        <Stack.Screen name="profile-edit" />
        <Stack.Screen name="vote/[voteId]" />
        <Stack.Screen name="vote/create" />
        <Stack.Screen name="vote/edit/[voteId]" />
        <Stack.Screen name="ai-preview" />
      </Stack.Protected>
      <Stack.Protected guard={isLoggedIn && isAdmin} redirectTo={homeOrLogin}>
        <Stack.Screen name="admin/index" />
        <Stack.Screen name="report-admin" />
        <Stack.Screen name="report-admin/[id]" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  // 키 이름이 theme.ts 의 FONT_FAMILY 값과 같아야 fontFamily 로 찾을 수 있다.
  const [isFontLoaded, fontError] = useFonts({
    IBMPlexSansKR_400Regular,
    IBMPlexSansKR_500Medium,
    IBMPlexSansKR_600SemiBold,
  });

  // 폰트가 준비되기 전에 그리면 기본 폰트로 깜빡이므로 잠깐 비워 둔다. 실패하면 기본 폰트로라도 띄운다.
  if (!isFontLoaded && !fontError) {
    return null;
  }

  return (
    <AppProviders>
      <StatusBar style="dark" />
      <RootStack />
    </AppProviders>
  );
}
