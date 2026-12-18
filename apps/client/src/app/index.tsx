import { Redirect } from 'expo-router';

// 첫 화면은 우선 채팅방 목록으로 보낸다. 로그인 화면이 생기면 로그인 여부에 따라 나눈다.
export default function HomeScreen() {
  return <Redirect href="/rooms" />;
}
