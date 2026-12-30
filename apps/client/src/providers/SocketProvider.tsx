import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { tokenStore } from '@/lib/session';
import { createChatSocket, type ChatSocket } from '@/lib/socket';
import { useAuth } from '@/providers/AuthProvider';

const SocketContext = createContext<ChatSocket | null>(null);

interface SocketProviderProps {
  children: ReactNode;
}

// 로그인한 동안 소켓을 하나만 연결해 두고 모든 화면이 같이 쓴다. 로그아웃하면 끊는다.
function SocketProvider({ children }: SocketProviderProps) {
  const { user, isLoggedIn } = useAuth();
  const userId = isLoggedIn ? (user?.id ?? null) : null;
  // 사용자가 바뀌면 새로 만든다
  const connection = useMemo(
    () => (userId === null ? null : createChatSocket(tokenStore)),
    [userId],
  );

  useEffect(() => {
    connection?.open();
    return () => connection?.close();
  }, [connection]);

  return <SocketContext value={connection?.socket ?? null}>{children}</SocketContext>;
}

// 서버 로그인이 아니면 null
export function useSocket(): ChatSocket | null {
  return useContext(SocketContext);
}

export function useIsSocketConnected(): boolean {
  const socket = useSocket();
  const subscribe = useCallback(
    (onChange: () => void) => {
      socket?.on('connect', onChange);
      socket?.on('disconnect', onChange);
      return () => {
        socket?.off('connect', onChange);
        socket?.off('disconnect', onChange);
      };
    },
    [socket],
  );
  return useSyncExternalStore(subscribe, () => socket?.connected ?? false);
}

export default SocketProvider;
