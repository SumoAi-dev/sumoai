import type { RoomListResponse } from '@sumo-ai/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useIsAppActive } from '@/hooks/common/useIsAppActive';
import { putRoomRead } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useAuth } from '@/providers/AuthProvider';
import { useIsSocketConnected } from '@/providers/SocketProvider';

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
  // 저장할 메시지와, 마지막으로 저장한 메시지
  const targetId = useRef<string | null>(null);
  const savedId = useRef<string | null>(null);
  const isSaving = useRef(false);

  useEffect(() => {
    if (!isWatching || latestMessageId === undefined || accessToken === null) {
      return;
    }
    targetId.current = latestMessageId;

    // 메시지가 연달아 와도 요청은 한 번에 하나만 보낸다. 그사이 온 것은 마지막 것만 이어서 저장한다.
    const saveUntilLatest = async () => {
      if (isSaving.current) {
        return;
      }
      isSaving.current = true;
      try {
        while (targetId.current !== null && targetId.current !== savedId.current) {
          const messageId = targetId.current;
          await putRoomRead(roomId, messageId, accessToken);
          savedId.current = messageId;
        }
        clearUnreadCount();
      } catch (error) {
        // 읽음은 다음 메시지가 오거나 방에 다시 들어오면 저장되므로 화면에 알리지 않는다
        console.warn('[room] 읽음 저장 실패', error);
      } finally {
        isSaving.current = false;
      }
    };

    const clearUnreadCount = () => {
      queryClient.setQueryData<RoomListResponse>(
        queryKeys.rooms.list(userId),
        (current) =>
          current && {
            rooms: current.rooms.map((room) =>
              room.id === roomId ? { ...room, unreadCount: 0 } : room,
            ),
          },
      );
      // 저장하기 전에 시작한 목록 조회가 옛 개수로 덮지 않게 다시 받는다
      if (queryClient.isFetching({ queryKey: queryKeys.rooms.lists() }) > 0) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.rooms.lists() });
      }
    };

    void saveUntilLatest();
  }, [isWatching, latestMessageId, accessToken, queryClient, userId, roomId]);
}
