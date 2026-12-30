import type { SocketMiddleware } from '#common/types/socket.type.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type { TokenProvider } from '#providers';
import type { UserRepository } from '#repositories';

type Deps = {
  tokenProvider: TokenProvider;
  userRepository: Pick<UserRepository, 'findByIdWithPassword'>;
};

// 소켓이 연결될 때 한 번만 실행된다. 앱은 io(url, { auth: { token } }) 로 액세스 토큰을 보낸다.
// 통과하면 socket.data 에 사용자 id 와 토큰 만료 시각을 넣고, 이후에는 이 값을 쓴다.
// 거부하면 앱의 connect_error 에 message 가 'AUTH_REQUIRED' 로 간다. 이때는 자동으로 재연결되지 않는다.
export function createSocketAuth({ tokenProvider, userRepository }: Deps): SocketMiddleware {
  const authenticate = async (...[socket, next]: Parameters<SocketMiddleware>) => {
    const token: unknown = socket.handshake.auth.token;
    if (typeof token !== 'string') {
      next(new Error('AUTH_REQUIRED'));
      return;
    }

    try {
      const { userId, expiresAt, passwordFingerprint } = await tokenProvider.readAccessToken(token);
      // 비밀번호를 바꾸기 전에 받은 토큰이면 거부한다. 탈퇴했는지는 연결된 뒤 socket.ts 가 확인한다.
      const user = await userRepository.findByIdWithPassword(parseUserId(userId));
      if (
        user?.deletedAt === null &&
        !tokenProvider.isCurrentPassword(passwordFingerprint, user.passwordHash)
      ) {
        next(new Error('AUTH_REQUIRED'));
        return;
      }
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
