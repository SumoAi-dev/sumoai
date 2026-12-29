import type { ClientToServerEvents, ServerToClientEvents } from '@sumo-ai/shared';
import { io, type Socket } from 'socket.io-client';
import { API_URL } from '@/lib/api';
import type { TokenStore } from '@/lib/tokenStore';

export type ChatSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

// 토큰을 다시 받지 못했을 때 기다렸다 다시 해 보는 시간
const RETRY_DELAY_MS = 3000;

// 로그인한 동안 쓰는 소켓 하나. 인터넷이 잠깐 끊긴 것은 Socket.IO 가 알아서 다시 연결한다.
// 서버가 토큰 때문에 끊거나 거부하면 자동으로 다시 연결하지 않으므로, 새 토큰을 받아 직접 연결한다.
// 만들기만 하고 연결은 open 을 불러야 한다.
export function createChatSocket(tokenStore: Pick<TokenStore, 'getAccessToken' | 'refresh'>) {
  let sentToken: string | null = null;
  let isClosed = true;
  let isFirstTry = true;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const socket: ChatSocket = io(API_URL, {
    // 서버가 웹소켓만 받는다
    transports: ['websocket'],
    // 계정을 바꿔 로그인했을 때 이전 연결을 같이 쓰지 않게 한다
    forceNew: true,
    autoConnect: false,
    // 연결할 때마다 불려서, 다시 연결할 때도 가장 새 토큰을 보낸다
    auth: (send) => {
      sentToken = tokenStore.getAccessToken();
      send({ token: sentToken });
    },
  });

  const reconnectWithNewToken = async () => {
    if (isClosed || sentToken === null) {
      return;
    }
    try {
      const newToken = await tokenStore.refresh(sentToken);
      // null 이면 다시 로그인해야 한다. AuthProvider 가 로그인 화면으로 보낸다.
      if (newToken !== null && !isClosed) {
        socket.connect();
      }
    } catch {
      scheduleReconnect();
    }
  };

  // 처음은 바로 하고, 연결되지 못한 채 또 거부되면 잠깐 기다린다. 서버에 쉬지 않고 요청하지 않게 한다.
  const scheduleReconnect = () => {
    if (isClosed) {
      return;
    }
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => void reconnectWithNewToken(), isFirstTry ? 0 : RETRY_DELAY_MS);
    isFirstTry = false;
  };

  socket.on('connect', () => {
    isFirstTry = true;
  });
  socket.on('connect_error', () => {
    // active 면 Socket.IO 가 알아서 다시 연결한다 (서버에 닿지 못한 경우)
    if (!socket.active) {
      scheduleReconnect();
    }
  });
  socket.on('disconnect', (reason) => {
    if (reason === 'io server disconnect') {
      scheduleReconnect();
    }
  });

  const open = () => {
    isClosed = false;
    isFirstTry = true;
    socket.connect();
  };
  const close = () => {
    isClosed = true;
    clearTimeout(retryTimer);
    socket.disconnect();
  };

  return { socket, open, close };
}
