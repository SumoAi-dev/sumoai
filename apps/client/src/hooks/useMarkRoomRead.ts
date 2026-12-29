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
import { clearUnreadCount, hasMessageAfter } from '@/utils/unreadCount';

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

    const handleSaved = (messageId: string) => {
      const listKey = queryKeys.rooms.list(userId);
      const list = queryClient.getQueryData<RoomListResponse>(listKey);
      // 응답을 기다리는 사이 목록이 더 새로운 메시지를 받았으면, 개수를 지우지 않고 다시 받는다
      const hasNewer = list !== undefined && hasMessageAfter(list, roomId, messageId);
      queryClient.setQueryData<RoomListResponse>(
        listKey,
        (current) => current && clearUnreadCount(current, roomId, messageId),
      );
      // 저장하기 전에 시작한 목록 조회가 옛 개수로 덮지 않게 다시 받는다
      if (hasNewer || queryClient.isFetching({ queryKey: queryKeys.rooms.lists() }) > 0) {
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
