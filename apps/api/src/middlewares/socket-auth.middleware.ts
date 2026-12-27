import type { SocketMiddleware } from '#common/types/socket.type.ts';
import type { TokenProvider } from '#providers';

type Deps = { tokenProvider: TokenProvider };

// 소켓이 연결될 때 한 번만 실행된다. 앱은 io(url, { auth: { token } }) 로 액세스 토큰을 보낸다.
// 통과하면 socket.data 에 사용자 id 와 토큰 만료 시각을 넣고, 이후에는 이 값을 쓴다.
// 거부하면 앱의 connect_error 에 message 가 'AUTH_REQUIRED' 로 간다. 이때는 자동으로 재연결되지 않는다.
export function createSocketAuth({ tokenProvider }: Deps): SocketMiddleware {
  const authenticate = async (...[socket, next]: Parameters<SocketMiddleware>) => {
    const token: unknown = socket.handshake.auth.token;
    if (typeof token !== 'string') {
      next(new Error('AUTH_REQUIRED'));
      return;
    }

    try {
      const { userId, expiresAt } = await tokenProvider.readAccessToken(token);
      socket.data.userId = userId;
      socket.data.tokenExpiresAt = expiresAt;
    } catch {
      next(new Error('AUTH_REQUIRED'));
      return;
    }
    next();
  };

  // Socket.IO 는 미들웨어가 돌려주는 Promise 를 기다리지 않는다. 결과는 next 로만 알린다.
  return (socket, next) => {
    void authenticate(socket, next);
  };
}
