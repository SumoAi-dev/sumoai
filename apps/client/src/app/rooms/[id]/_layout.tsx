import { Stack } from 'expo-router';

// 정보 화면을 주소로 바로 열거나 새로고침해도 채팅방(index)을 항상 그 아래에 깔아 둔다.
// 그래야 패널 뒤로 채팅방이 비치고, 닫으면 채팅방으로 돌아간다.
export const unstable_settings = { anchor: 'index' };

export default function RoomLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* 채팅방 정보는 채팅방 위에 겹쳐 띄운다. 슬라이드는 화면 안에서 직접 움직인다. */}
      <Stack.Screen
        name="info"
        // gestureEnabled: iOS 기본 모달 닫기 제스처를 끈다. 닫는 스와이프는 화면 안에서 직접 처리한다.
        options={{ presentation: 'transparentModal', animation: 'none', gestureEnabled: false }}
      />
    </Stack>
  );
}
