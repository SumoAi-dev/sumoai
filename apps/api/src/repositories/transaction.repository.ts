import type { Db } from '#providers';
import { EmailCodeRepository } from './email-code.repository.ts';
import { MessageRepository } from './message.repository.ts';
import { RefreshTokenRepository } from './refresh-token.repository.ts';
import { RoomMemberRepository } from './room-member.repository.ts';
import { RoomRepository } from './room.repository.ts';
import { UserConsentRepository } from './user-consent.repository.ts';
import { UserRepository } from './user.repository.ts';
import { VoteRepository } from './vote.repository.ts';

// 트랜잭션 안에서 쓰는 저장소 묶음. 모두 같은 tx 로 쿼리를 보낸다.
export type TransactionRepositories = {
  userRepository: UserRepository;
  refreshTokenRepository: RefreshTokenRepository;
  userConsentRepository: UserConsentRepository;
  emailCodeRepository: EmailCodeRepository;
  voteRepository: VoteRepository;
  roomRepository: RoomRepository;
  roomMemberRepository: RoomMemberRepository;
  messageRepository: MessageRepository;
};

// 서비스가 받는 트랜잭션 실행기 모양. 서비스는 필요한 저장소 메서드만 골라 R 로 적는다.
// 테스트에서는 메모리 저장소로 work 를 바로 실행하는 가짜를 넣는다.
export type TransactionRunner<R> = {
  run<T>(work: (repositories: R) => Promise<T>): Promise<T>;
};

type Deps = { db: Db };

// 여러 저장 작업을 하나의 트랜잭션으로 묶는다. work 가 끝나면 커밋하고, 에러를 던지면 모두 되돌린다.
// 예: 탈퇴(방 나가기 + 개인정보 비우기 + 토큰 폐기), 리프레시(옛 토큰 폐기 + 새 토큰 저장)
export class TransactionRepository {
  private readonly db: Db;

  constructor({ db }: Deps) {
    this.db = db;
  }

  run<T>(work: (repositories: TransactionRepositories) => Promise<T>): Promise<T> {
    return this.db.transaction((tx) =>
      work({
        userRepository: new UserRepository({ db: tx }),
        refreshTokenRepository: new RefreshTokenRepository({ db: tx }),
        userConsentRepository: new UserConsentRepository({ db: tx }),
        emailCodeRepository: new EmailCodeRepository({ db: tx }),
        voteRepository: new VoteRepository({ db: tx }),
        roomRepository: new RoomRepository({ db: tx }),
        roomMemberRepository: new RoomMemberRepository({ db: tx }),
        messageRepository: new MessageRepository({ db: tx }),
      }),
    );
  }
}
