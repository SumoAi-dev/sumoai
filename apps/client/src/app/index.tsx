import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useAuth } from '@/providers/AuthProvider';

// 로그인한 뒤 처음 보이는 화면. 채팅방 목록으로, 관리자는 관리자 화면으로 보낸다.
// <Redirect href="/rooms" /> 로 바꾸면 로그인 직후(Stack.Protected 가 바뀌는 순간) 이동이 묻혀 빈 화면에 멈춘다.
export default function HomeScreen() {
  const router = useRouter();
  const { isAdmin } = useAuth();

  useEffect(() => {
    router.replace(isAdmin ? '/admin' : '/rooms');
  }, [router, isAdmin]);

  return null;
}
