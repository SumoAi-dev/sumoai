import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { usePendingInvite } from '@/providers/PendingInviteProvider';

// 로그인한 뒤 처음 보이는 화면. 채팅방 목록으로 보낸다.
// 초대 화면에서 로그인하러 온 사람은 그 초대 화면으로 돌려보낸다.
// <Redirect href="/rooms" /> 로 바꾸면 로그인 직후(Stack.Protected 가 바뀌는 순간) 이동이 묻혀 빈 화면에 멈춘다.
export default function HomeScreen() {
  const router = useRouter();
  const { pendingInviteCode } = usePendingInvite();

  useEffect(() => {
    if (pendingInviteCode) {
      router.replace(`/invite/${encodeURIComponent(pendingInviteCode)}`);
    } else {
      router.replace('/rooms');
    }
  }, [router, pendingInviteCode]);

  return null;
}
