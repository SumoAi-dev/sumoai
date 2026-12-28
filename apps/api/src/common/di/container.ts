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
  AiController,
  AuthController,
  Controller,
  DevAuthController,
  HealthController,
  MessageController,
  MessageSocketController,
  RoomController,
  RoomSocketController,
  UserController,
  VoteController,
} from '#controllers';
import { createRequireAuth, createSocketAuth } from '#middlewares';
import {
  createAnthropic,
  createDb,
  GoogleAuthProvider,
  SocketProvider,
  TokenProvider,
} from '#providers';
import {
  MessageRepository,
  RefreshTokenRepository,
  RoomMemberRepository,
  TransactionRepository,
  UserConsentRepository,
  UserRepository,
  VoteRepository,
} from '#repositories';
<<<<<<< HEAD
import { AiService, AuthService, UserService, VoteService } from '#services';
=======
import { AiService, AuthService, MessageService, RoomService, UserService } from '#services';
>>>>>>> origin/develop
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
  tokenProvider: TokenProvider;
  socketProvider: SocketProvider;

  // repositories
  userRepository: UserRepository;
  refreshTokenRepository: RefreshTokenRepository;
  userConsentRepository: UserConsentRepository;
<<<<<<< HEAD
  voteRepository: VoteRepository;
=======
  roomMemberRepository: RoomMemberRepository;
  messageRepository: MessageRepository;
>>>>>>> origin/develop
  transactionRepository: TransactionRepository;

  // services
  aiService: AiService;
  authService: AuthService;
  userService: UserService;
<<<<<<< HEAD
  voteService: VoteService;
=======
  roomService: RoomService;
  messageService: MessageService;
>>>>>>> origin/develop

  // middlewares
  requireAuth: RequestHandler;
  socketAuth: SocketMiddleware;

  // controllers
  healthController: HealthController;
  aiController: AiController;
  authController: AuthController;
  userController: UserController;
  devAuthController: DevAuthController;
<<<<<<< HEAD
  voteController: VoteController;
=======
  roomController: RoomController;
  messageController: MessageController;
  roomSocketController: RoomSocketController;
  messageSocketController: MessageSocketController;
>>>>>>> origin/develop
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

    tokenProvider: asClass(TokenProvider, {
      lifetime: Lifetime.SINGLETON,
    }),

    socketProvider: asClass(SocketProvider, {
      lifetime: Lifetime.SINGLETON,
    }),

    userRepository: asClass(UserRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    refreshTokenRepository: asClass(RefreshTokenRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    userConsentRepository: asClass(UserConsentRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

<<<<<<< HEAD
    voteRepository: asClass(VoteRepository, {
      lifetime: Lifetime.SINGLETON,
    }),
=======
    roomMemberRepository: asClass(RoomMemberRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    messageRepository: asClass(MessageRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

>>>>>>> origin/develop
    transactionRepository: asClass(TransactionRepository, {
      lifetime: Lifetime.SINGLETON,
    }),

    aiService: asClass(AiService, {
      lifetime: Lifetime.SINGLETON,
    }),

    authService: asClass(AuthService, {
      lifetime: Lifetime.SINGLETON,
    }),

    userService: asClass(UserService, {
      lifetime: Lifetime.SINGLETON,
    }),

<<<<<<< HEAD
    voteService: asClass(VoteService, {
      lifetime: Lifetime.SINGLETON,
    }),
=======
    roomService: asClass(RoomService, {
      lifetime: Lifetime.SINGLETON,
    }),

    messageService: asClass(MessageService, {
      lifetime: Lifetime.SINGLETON,
    }),

>>>>>>> origin/develop
    requireAuth: asFunction(createRequireAuth, {
      lifetime: Lifetime.SINGLETON,
    }),

    socketAuth: asFunction(createSocketAuth, {
      lifetime: Lifetime.SINGLETON,
    }),

    healthController: asClass(HealthController, {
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

    devAuthController: asClass(DevAuthController, {
      lifetime: Lifetime.SINGLETON,
    }),

<<<<<<< HEAD
    voteController: asClass(VoteController, {
      lifetime: Lifetime.SINGLETON,
    }),
=======
    roomController: asClass(RoomController, {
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

>>>>>>> origin/develop
    controller: asClass(Controller, {
      lifetime: Lifetime.SINGLETON,
    }),
  } satisfies { [k in keyof Cradle]: Resolver<Cradle[k]> });

  return container.cradle;
};
