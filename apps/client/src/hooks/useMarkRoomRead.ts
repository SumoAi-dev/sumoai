import type { RoomListResponse } from '@sumo-ai/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { useIsAppActive } from '@/hooks/common/useIsAppActive';
import { putRoomRead } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { RoomReadSaver } from '@/lib/roomReadSaver';
import { useAuth } from '@/providers/AuthProvider';
import { useIsSocketConnected } from '@/providers/SocketProvider';
import { clearUnreadCount } from '@/utils/unreadCount';

// 채팅방을 보고 있는 동안 가장 최근 메시지까지 읽었다고 서버에 저장한다.
// 다른 화면이나 다른 앱을 보고 있을 때 온 메시지는, 돌아왔을 때 읽은 것으로 저장한다.
export function useMarkRoomRead(roomId: string, latestMessageId: string | undefined) {
  const queryClient = useQueryClient();
  const { user, accessToken } = useAuth();
  const userId = user?.id ?? null;
  const isFocused = useIsFocused();
  const isAppActive = useIsAppActive();
  // 저장에 실패한 뒤 다시 연결되면 한 번 더 해 본다
  const isConnected = useIsSocketConnected();
  const isWatching = isFocused && isAppActive && isConnected;
  const [saver] = useState(() => new RoomReadSaver());

  useEffect(() => {
    if (!isWatching || latestMessageId === undefined || accessToken === null) {
      return undefined;
    }

    const handleSaved = (messageId: string, isStillWatching: boolean) => {
      queryClient.setQueryData<RoomListResponse>(
        queryKeys.rooms.list(userId),
        (current) => current && clearUnreadCount(current, roomId, messageId),
      );
      // 방을 벗어난 뒤에 저장이 끝났으면, 그사이 받은 목록의 개수가 틀릴 수 있어 다시 받는다.
      // 방을 보고 있으면 목록으로 돌아갈 때 다시 받으므로, 받는 중인 조회가 옛 개수로 덮는 것만 막는다.
      if (!isStillWatching || queryClient.isFetching({ queryKey: queryKeys.rooms.lists() }) > 0) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.rooms.lists() });
      }
    };

    saver.watch(latestMessageId, {
      save: (messageId) => putRoomRead(roomId, messageId, accessToken),
      onSaved: handleSaved,
    });
    return () => saver.stop();
  }, [saver, isWatching, latestMessageId, accessToken, queryClient, userId, roomId]);
}
