import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import AiRoomPanel from '@/components/ai/AiRoomPanel';
import { findSampleRoom, sampleMembers } from '@/mocks/chatRoomMock';
import { goBackOrReplace } from '@/utils/goBackOrReplace';

// 개발용 AI 패널 미리보기. 실제 사용은 채팅방 AI 버튼에서 연다.
export default function AiPreviewScreen() {
  const router = useRouter();
  const room = findSampleRoom('japan-trip');

  return (
    <View style={styles.screen}>
      <AiRoomPanel
        roomId={room.id}
        roomName={room.title}
        memberCount={sampleMembers.length}
        onClose={() => goBackOrReplace('/rooms')}
        onAskVote={() => router.push({ pathname: '/vote/create', params: { roomId: room.id } })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
});
