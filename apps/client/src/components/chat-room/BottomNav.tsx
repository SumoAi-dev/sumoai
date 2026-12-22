import BottomTabBar from '@/components/ui/BottomTabBar';

// 채팅방 목록 아래 탭 바. 실제 모양은 BottomTabBar 하나를 쓴다.
interface BottomNavProps {
  onMyInfoPress?: () => void;
}

function BottomNav({ onMyInfoPress }: BottomNavProps) {
  return (
    <BottomTabBar
      activeTab="chat"
      onTabPress={(tab) => {
        if (tab === 'me') {
          onMyInfoPress?.();
        }
      }}
    />
  );
}

export default BottomNav;
