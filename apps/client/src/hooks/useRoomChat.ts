import type { ChatMessage, MessageSendRequest } from '@sumo-ai/shared';
import { useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState } from 'react';
import { queryKeys } from '@/lib/queryKeys';
import type { ChatSocket } from '@/lib/socket';
import { useAuth } from '@/providers/AuthProvider';
import { useSocket } from '@/providers/SocketProvider';

const ACK_TIMEOUT_MS = 10_000;
const JOIN_RETRY_DELAY_MS = 3000;
// 답을 못 받으면 같은 clientMessageId 로 한 번 더 보낸다
const SEND_ATTEMPTS = 2;

// 보냈지만 아직 저장됐다는 답을 받지 못한 메시지
export type PendingMessage = MessageSendRequest & { status: 'sending' | 'failed' };

// 저장된 메시지를 돌려준다. 끝내 보내지 못했거나 서버가 거부하면 null
async function deliver(
  socket: ChatSocket,
  request: MessageSendRequest,
  attemptsLeft = SEND_ATTEMPTS,
): Promise<ChatMessage | null> {
  try {
    // 연결이 끊겨 있으면 Socket.IO 가 갖고 있다가 다시 연결되면 보낸다
    const result = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('message:send', request);
    return result.ok ? result.message : null;
  } catch {
    // 답을 못 받았을 뿐 저장됐을 수도 있다. id 가 같아서 다시 보내도 두 번 저장되지 않는다.
    return attemptsLeft > 1 ? deliver(socket, request, attemptsLeft - 1) : null;
  }
}

// 방 하나의 실시간 채팅: 입장, 새 메시지 받기, 보내기
export function useRoomChat(roomId: string) {
  const queryClient = useQueryClient();
  const socket = useSocket();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  // 이 화면에 있는 동안 소켓으로 받은 메시지
  const [liveMessages, setLiveMessages] = useState<ChatMessage[]>([]);
  // 최신이 맨 앞이다
  const [pendingMessages, setPendingMessages] = useState<PendingMessage[]>([]);
  // 앞 메시지가 저장된 뒤에 다음 것을 보내서 순서가 바뀌지 않게 한다
  const sendQueue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!socket) {
      return undefined;
    }
    let isLeft = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    // 입장하기 전에 온 메시지는 소켓으로 오지 않으므로, 입장한 뒤에 조회 API 로 다시 받는다.
    const fetchMissedMessages = async () => {
      const queryKey = queryKeys.rooms.messages(userId, roomId);
      if (queryClient.getQueryData(queryKey) === undefined) {
        // 첫 조회가 아직 진행 중이면 끝나기를 기다린다. 입장 전에 시작한 조회라 한 번 더 받아야 한다.
        await queryClient.refetchQueries({ queryKey }, { cancelRefetch: false });
      }
      // 실패하면 에러를 던지게 해서, join 이 잠시 뒤 다시 입장하고 다시 조회한다.
      await queryClient.refetchQueries({ queryKey }, { throwOnError: true });
    };

    // 연결될 때마다 다시 입장해야 한다. 서버는 끊긴 소켓이 있던 방을 기억하지 않는다.
    const join = async () => {
      clearTimeout(retryTimer);
      try {
        const result = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('room:join', { roomId });
        if (isLeft) {
          return;
        }
        if (result.ok) {
          await fetchMissedMessages();
          return;
        }
        // 멤버가 아니면 다시 해도 같다. 안내는 방 정보 조회가 실패하면서 화면에 나온다.
        if (result.error.code === 'ROOM_NOT_FOUND') {
          return;
        }
      } catch {
        // 입장 답을 못 받았거나 놓친 메시지를 조회하지 못했다. 끊긴 것이면 connect 때 다시 입장한다.
      }
      if (!isLeft && socket.connected) {
        retryTimer = setTimeout(() => void join(), JOIN_RETRY_DELAY_MS);
      }
    };
    const handleConnect = () => void join();
    const handleMessage = (message: ChatMessage) => {
      if (message.roomId === roomId) {
        setLiveMessages((current) => [message, ...current]);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('message:new', handleMessage);
    if (socket.connected) {
      handleConnect();
    }
    return () => {
      isLeft = true;
      clearTimeout(retryTimer);
      socket.off('connect', handleConnect);
      socket.off('message:new', handleMessage);
    };
  }, [socket, queryClient, userId, roomId]);

  const send = (request: MessageSendRequest) => {
    if (!socket) {
      return;
    }
    const previous = sendQueue.current;
    const run = async () => {
      await previous;
      const message = await deliver(socket, request);
      if (message) {
        setLiveMessages((current) => [message, ...current]);
      }
      setPendingMessages((current) =>
        message
          ? current.filter((pending) => pending.clientMessageId !== request.clientMessageId)
          : current.map((pending) =>
              pending.clientMessageId === request.clientMessageId
                ? { ...pending, status: 'failed' }
                : pending,
            ),
      );
    };
    sendQueue.current = run();
  };

  const sendMessage = (content: string) => {
    const request = { roomId, content, clientMessageId: randomUUID() };
    setPendingMessages((current) => [{ ...request, status: 'sending' }, ...current]);
    send(request);
  };

  // 실패한 메시지를 같은 clientMessageId 로 다시 보낸다
  const retryMessage = (clientMessageId: string) => {
    const failed = pendingMessages.find(
      (pending) => pending.clientMessageId === clientMessageId && pending.status === 'failed',
    );
    if (!failed) {
      return;
    }
    setPendingMessages((current) =>
      current.map((pending) =>
        pending.clientMessageId === clientMessageId ? { ...pending, status: 'sending' } : pending,
      ),
    );
    send({ roomId: failed.roomId, content: failed.content, clientMessageId });
  };

  return { liveMessages, pendingMessages, sendMessage, retryMessage };
}
