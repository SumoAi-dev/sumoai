import { createApp } from '../app.ts';
import { env } from '#common/config/env.ts';
import {
  AdminController,
  AiController,
  AppLinkController,
  AuthController,
  Controller,
  DevAuthController,
  HealthController,
  InviteController,
  MessageController,
  ReportController,
  RoomController,
  UserController,
  VoteController,
} from '#controllers';
import { createRequireAdmin, createRequireAuth } from '#middlewares';
import {
  GoogleAuthProvider,
  SocketProvider,
  TokenProvider,
  type AnthropicClient,
} from '#providers';
import {
  AiService,
  AuthService,
  EmailAuthService,
  UserService,
  VoteService,
  type MessageService,
  type ReportService,
  type RoomService,
} from '#services';
import {
  MemoryEmailCodeRepository,
  MemoryRefreshTokenRepository,
  MemoryTransactionRepository,
  MemoryUserConsentRepository,
  MemoryUserRepository,
} from './memory-auth-repositories.util.ts';
import { createMemoryRoomRepositories } from './memory-room-repositories.util.ts';
import { MemoryVoteRepository } from './memory-vote-repository.util.ts';

// 테스트 전용: 저장소를 메모리로 바꿔 끼운 앱. CI 에는 DB 가 없다.
// isDevLoginEnabled 를 넘기면 개발용 로그인 경로를 켜고 끌 수 있다 (기본: 꺼짐).
// 진짜 구글 검증기는 인터넷(구글 공개키)이 필요해서 /auth/google 의 성공 흐름은 auth.service.test.ts 에서 본다.
// 메시지 · 채팅방 API 는 가짜 함수를 넘겨서 확인한다. 서비스의 흐름은 각 service.test.ts 에서 본다.
type Options = {
  isDevLoginEnabled?: boolean;
  roomService?: Partial<
    Pick<
      RoomService,
      'list' | 'get' | 'create' | 'getInvite' | 'getInvitePreview' | 'join' | 'markRead' | 'leave'
    >
  >;
  listMessages?: MessageService['list'];
  androidCertFingerprints?: string[];
  appInstallUrl?: string | null;
};

export function createTestApp({
  isDevLoginEnabled = false,
  roomService,
  listMessages = async () => ({ messages: [], nextCursor: null }),
  androidCertFingerprints = [],
  appInstallUrl = null,
}: Options = {}) {
  const tokenProvider = new TokenProvider({ env });
  const socketProvider = new SocketProvider();
  const userRepository = new MemoryUserRepository();
  const refreshTokenRepository = new MemoryRefreshTokenRepository();
  const userConsentRepository = new MemoryUserConsentRepository();
  const emailCodeRepository = new MemoryEmailCodeRepository();
  // 메일로 보낸 인증번호. 테스트에서 메일함 대신 꺼내 본다.
  const sentCodes = new Map<string, string>();
  const voteRepository = new MemoryVoteRepository(userRepository);
  const { roomRepository, roomMemberRepository } = createMemoryRoomRepositories();
  const transactionRepository = new MemoryTransactionRepository({
    userRepository,
    refreshTokenRepository,
    userConsentRepository,
    emailCodeRepository,
    voteRepository,
    roomRepository,
    roomMemberRepository,
  });
  const requireAuth = createRequireAuth({ tokenProvider, userRepository });
  const requireAdmin = createRequireAdmin({ userRepository });

  const authService = new AuthService({
    googleAuthProvider: new GoogleAuthProvider({ env }),
    tokenProvider,
    userRepository,
    refreshTokenRepository,
    userConsentRepository,
    transactionRepository,
  });
  const emailAuthService = new EmailAuthService({
    authService,
    mailProvider: {
      sendSignupCode: async (email, code) => {
        sentCodes.set(email, code);
      },
    },
    tokenProvider,
    userRepository,
    emailCodeRepository,
    transactionRepository,
  });
  const userService = new UserService({ userRepository, transactionRepository });
  const voteService = new VoteService({ voteRepository, transactionRepository });

  const controller = new Controller({
    env: { devLoginEnabled: isDevLoginEnabled },
    healthController: new HealthController(),
    appLinkController: new AppLinkController({
      env: { androidCertFingerprints, appInstallUrl },
    }),
    // 로그인 테스트는 /ai 를 부르지 않는다. AI 흐름은 ai.controller.test.ts 에서 본다.
    aiController: new AiController({
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      aiService: new AiService({ anthropic: {} as unknown as AnthropicClient }),
      roomService: { assertMember: async () => {} },
      voteService,
      requireAuth,
    }),
    authController: new AuthController({ authService, emailAuthService, requireAuth }),
    userController: new UserController({ userService, socketProvider, requireAuth }),
    // 로그인 테스트는 신고 API 를 부르지 않는다. 저장소는 DB 가 필요해서 빈 값으로 둔다.
    reportController: new ReportController({
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion, typescript/no-unsafe-class-instance-assignment
      reportService: {} as ReportService,
      requireAuth,
      requireAdmin,
    }),
    roomController: new RoomController({
      roomService: {
        list: async () => ({ rooms: [] }),
        get: async () => ({ id: '1', title: '', createdAt: '', members: [] }),
        create: async () => ({ id: '1', title: '' }),
        getInvite: async () => ({ inviteCode: '', inviteExpiresAt: '' }),
        markRead: async () => {},
        leave: async () => {},
        ...roomService,
      },
      socketProvider,
      requireAuth,
    }),
    inviteController: new InviteController({
      roomService: {
        getInvitePreview: async () => ({ title: '', memberCount: 0 }),
        join: async () => ({ roomId: '1' }),
        ...roomService,
      },
      requireAuth,
    }),
    messageController: new MessageController({
      messageService: { list: listMessages },
      requireAuth,
    }),
    devAuthController: new DevAuthController({ authService }),
    voteController: new VoteController({ voteService, requireAuth }),
    adminController: new AdminController({ requireAuth, requireAdmin }),
  });

  // 로그인한 사용자 한 명과 그 액세스 토큰을 만든다. 여러 명이 필요하면 다른 값을 넘긴다.
  async function createLoggedInUser({ providerUserId = 'google-sub-1', nickname = '재영' } = {}) {
    const user = await userRepository.create({
      provider: 'google',
      providerUserId,
      nickname,
      // 한 이메일은 한 명만 쓸 수 있어서, 여러 명을 만들면 이메일도 다르게 한다
      email:
        providerUserId === 'google-sub-1'
          ? 'jaeyoung@example.com'
          : `${providerUserId}@example.com`,
      profileImageUrl: null,
    });
    const accessToken = await tokenProvider.signAccessToken(user.id.toString());
    return { user, accessToken };
  }

  return {
    app: createApp({ env, controller }),
    createLoggedInUser,
    userRepository,
    userConsentRepository,
    emailCodeRepository,
    sentCodes,
    voteRepository,
    voteService,
    socketProvider,
  };
}
