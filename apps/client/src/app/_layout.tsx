import {
  IBMPlexSansKR_400Regular,
  IBMPlexSansKR_500Medium,
  IBMPlexSansKR_600SemiBold,
  useFonts,
} from '@expo-google-fonts/ibm-plex-sans-kr';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import AppProviders from '@/providers/AppProviders';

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
      <Stack screenOptions={{ headerShown: false }}>
        {/* 채팅방 정보는 채팅방 위에 겹쳐 띄운다. 슬라이드는 화면 안에서 직접 움직인다. */}
        <Stack.Screen
          name="rooms/[id]/info"
          // gestureEnabled: iOS 기본 모달 닫기 제스처를 끈다. 닫는 스와이프는 화면 안에서 직접 처리한다.
          options={{ presentation: 'transparentModal', animation: 'none', gestureEnabled: false }}
        />
      </Stack>
    </AppProviders>
  );
}
