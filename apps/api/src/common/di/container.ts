import {
  asClass,
  asFunction,
  asValue,
  createContainer as createAwilixContainer,
  InjectionMode,
  Lifetime,
  type Resolver,
} from 'awilix';
import type { RequestHandler } from 'express';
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
  MessageSocketController,
  RoomController,
  RoomSocketController,
  ReportController,
  UserController,
  VoteController,
} from '#controllers';
import { createRequireAdmin, createRequireAuth, createSocketAuth } from '#middlewares';
import {
  createAnthropic,
  createDb,
  GoogleAuthProvider,
  MailProvider,
  SocketProvider,
  TokenProvider,
} from '#providers';
import {
  EmailCodeRepository,
  MessageRepository,
  RefreshTokenRepository,
  RoomMemberRepository,
  RoomRepository,
  TransactionRepository,
  UserConsentRepository,
  ReportRepository,
  UserRepository,
  VoteRepository,
} from '#repositories';
import {
  AiService,
  AuthService,
  EmailAuthService,
  MessageService,
  ReportService,
  RoomService,
  UserService,
  VoteService,
} from '#services';
import type { Env } from '#common/config/env.ts';
import type { SocketMiddleware } from '#common/types/socket.type.ts';
import type { AnthropicClient, Db } from '#providers';

export interface Cradle {
  // config
  env: Env;

  // providers
  db: Db;
  anthropic: AnthropicClient;
  googleAuthProvider: GoogleAuthProvider;
  mailProvider: MailProvider;
  tokenProvider: TokenProvider;
  socketProvider: SocketProvider;

  // repositories
  userRepository: UserRepository;
  reportRepository: ReportRepository;
  refreshTokenRepository: RefreshTokenRepository;
  userConsentRepository: UserConsentRepository;
  emailCodeRepository: EmailCodeRepository;
  roomRepository: RoomRepository;
  voteRepository: VoteRepository;
  roomMemberRepository: RoomMemberRepository;
  messageRepository: MessageRepository;
  transactionRepository: TransactionRepository;

  // services
  aiService: AiService;
  authService: AuthService;
  emailAuthService: EmailAuthService;
  userService: UserService;
  voteService: VoteService;
  roomService: RoomService;
  messageService: MessageService;
  reportService: ReportService;

  // middlewares
  requireAuth: RequestHandler;
  requireAdmin: RequestHandler;
  socketAuth: SocketMiddleware;

  // controllers
  healthController: HealthController;
  appLinkController: AppLinkController;
  adminController: AdminController;
  aiController: AiController;
  authController: AuthController;
  userController: UserController;
  reportController: ReportController;
  devAuthController: DevAuthController;
  voteController: VoteController;
  roomController: RoomController;
  inviteController: InviteController;
  messageController: MessageController;
  roomSocketController: RoomSocketController;
  messageSocketController: MessageSocketController;
  controller: Controller;
}

export const createContainer = () => {
  const container = createAwilixContainer<Cradle>({
    injectionMode: InjectionMode.PROXY,
    strict: true,
  });

  container.register({
    env: asValue(env),

    // 처음 db를 만드는 상황도 있을 수 있기 때문에 function 구조로 제작.
    db: asFunction(createDb, {
      lifetime: Lifetime.SINGLETON,
    }),

    anthropic: asFunction(createAnthropic, {
      lifetime: Lifetime.SINGLETON,
    }),

    googleAuthProvider: asClass(GoogleAuthProvider, {
      lifetime: Lifetime.SINGLETON,
    }),

    mailProvider: asClass(MailProvider, {
      lifetime: Lifetime.SINGLETON,
    }),

    tokenProvider: asClass(TokenProvider, {
      lifetime: Lifetime.SINGLETON,
    }),

    socketProvider: asClass(SocketProvider, {
      lifetime: Lifetime.SINGLETON,
    }),

    userRepository: asClass(UserRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    reportRepository: asClass(ReportRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    refreshTokenRepository: asClass(RefreshTokenRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    userConsentRepository: asClass(UserConsentRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    emailCodeRepository: asClass(EmailCodeRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    roomRepository: asClass(RoomRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    voteRepository: asClass(VoteRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    roomMemberRepository: asClass(RoomMemberRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    messageRepository: asClass(MessageRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    transactionRepository: asClass(TransactionRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    aiService: asClass(AiService, {
      lifetime: Lifetime.SINGLETON,
    }),

    authService: asClass(AuthService, {
      lifetime: Lifetime.SINGLETON,
    }),

    emailAuthService: asClass(EmailAuthService, {
      lifetime: Lifetime.SINGLETON,
    }),

    userService: asClass(UserService, {
      lifetime: Lifetime.SINGLETON,
    }),

    reportService: asClass(ReportService, {
      lifetime: Lifetime.SINGLETON,
    }),

    voteService: asClass(VoteService, {
      lifetime: Lifetime.SINGLETON,
    }),

    roomService: asClass(RoomService, {
      lifetime: Lifetime.SINGLETON,
    }),

    messageService: asClass(MessageService, {
      lifetime: Lifetime.SINGLETON,
    }),

    requireAuth: asFunction(createRequireAuth, {
      lifetime: Lifetime.SINGLETON,
    }),

    requireAdmin: asFunction(createRequireAdmin, {
      lifetime: Lifetime.SINGLETON,
    }),

    socketAuth: asFunction(createSocketAuth, {
      lifetime: Lifetime.SINGLETON,
    }),

    healthController: asClass(HealthController, {
      lifetime: Lifetime.SINGLETON,
    }),

    appLinkController: asClass(AppLinkController, {
      lifetime: Lifetime.SINGLETON,
    }),

    adminController: asClass(AdminController, {
      lifetime: Lifetime.SINGLETON,
    }),

    aiController: asClass(AiController, {
      lifetime: Lifetime.SINGLETON,
    }),

    authController: asClass(AuthController, {
      lifetime: Lifetime.SINGLETON,
    }),

    userController: asClass(UserController, {
      lifetime: Lifetime.SINGLETON,
    }),

    reportController: asClass(ReportController, {
      lifetime: Lifetime.SINGLETON,
    }),

    devAuthController: asClass(DevAuthController, {
      lifetime: Lifetime.SINGLETON,
    }),

    voteController: asClass(VoteController, {
      lifetime: Lifetime.SINGLETON,
    }),

    roomController: asClass(RoomController, {
      lifetime: Lifetime.SINGLETON,
    }),

    inviteController: asClass(InviteController, {
      lifetime: Lifetime.SINGLETON,
    }),

    messageController: asClass(MessageController, {
      lifetime: Lifetime.SINGLETON,
    }),

    roomSocketController: asClass(RoomSocketController, {
      lifetime: Lifetime.SINGLETON,
    }),

    messageSocketController: asClass(MessageSocketController, {
      lifetime: Lifetime.SINGLETON,
    }),

    controller: asClass(Controller, {
      lifetime: Lifetime.SINGLETON,
    }),
  } satisfies { [k in keyof Cradle]: Resolver<Cradle[k]> });

  return container.cradle;
};
