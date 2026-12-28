import type {
  AgreeConsentsRequest,
  AgreeConsentsResponse,
  UpdateProfileResponse,
} from '@sumo-ai/shared';
import { REQUIRED_CONSENTS } from '#common/constants/consent.constant.ts';
import { HttpError } from '#common/errors/http-error.util.ts';
import { toAuthUser } from '#common/utils/auth-user.util.ts';
import { hasAgreedRequiredConsents } from '#common/utils/consent.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type {
  RefreshTokenRepository,
  RoomMemberRepository,
  RoomRepository,
  TransactionRunner,
  UserConsentRepository,
  UserRepository,
  VoteRepository,
} from '#repositories';
import { leaveLockedRoom, type LeaveRoomRepositories } from './room.service.ts';

// 트랜잭션 안에서 쓰는 저장소 메서드
type UserTransactionRepositories = {
  userRepository: Pick<UserRepository, 'lockActive' | 'anonymize'>;
  refreshTokenRepository: Pick<RefreshTokenRepository, 'revokeAllForUser'>;
  userConsentRepository: Pick<UserConsentRepository, 'createAgreed' | 'findAgreedByUserId'>;
<<<<<<< HEAD
  voteRepository: Pick<VoteRepository, 'deleteOpenResponsesByUser'>;
=======
  roomRepository: LeaveRoomRepositories['roomRepository'] & Pick<RoomRepository, 'lockActive'>;
  roomMemberRepository: LeaveRoomRepositories['roomMemberRepository'] &
    Pick<RoomMemberRepository, 'findActiveRoomIds'>;
>>>>>>> origin/develop
};

// 테스트에서 메모리 저장소를 넣을 수 있게 쓰는 메서드만 받는다.
type Deps = {
  userRepository: Pick<UserRepository, 'findById' | 'updateNickname'>;
  transactionRepository: TransactionRunner<UserTransactionRepositories>;
};

function userNotFound() {
  return new HttpError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
}

// 내 정보: 약관 동의 저장 · 닉네임 수정 · 회원 탈퇴
export class UserService {
  private readonly userRepository: Deps['userRepository'];
  private readonly transactionRepository: Deps['transactionRepository'];

  constructor({ userRepository, transactionRepository }: Deps) {
    this.userRepository = userRepository;
    this.transactionRepository = transactionRepository;
  }

  // 약관 동의 저장. 앱이 보여 준 약관이 지금 버전과 같아야 하고, 필수 약관이 모두 있어야 한다.
  // 사용자 줄을 잠근 트랜잭션에서 저장해서, 같은 사용자의 동의가 동시에 와도 하나씩 처리된다.
  async agreeConsents(
    userId: string,
    consents: AgreeConsentsRequest['consents'],
  ): Promise<AgreeConsentsResponse> {
    const id = parseUserId(userId);

    const isOutdated = consents.some(
      (consent) =>
        REQUIRED_CONSENTS.find((required) => required.type === consent.type)?.version !==
        consent.version,
    );
    if (isOutdated) {
      throw new HttpError(409, 'OUTDATED_TERMS', '약관이 바뀌었어요. 새 약관을 확인해 주세요.');
    }

    const isMissingRequired = REQUIRED_CONSENTS.some(
      (required) => !consents.some((consent) => consent.type === required.type),
    );
    if (isMissingRequired) {
      throw new HttpError(400, 'REQUIRED_TERMS_MISSING', '필수 약관에 모두 동의해야 합니다.');
    }

    const result = await this.transactionRepository.run(
      async ({ userRepository, userConsentRepository }) => {
        const user = await userRepository.lockActive(id);
        if (!user) {
          return null;
        }
        await userConsentRepository.createAgreed(user.id, consents);
        const agreed = await userConsentRepository.findAgreedByUserId(user.id);
        return { hasAgreedTerms: hasAgreedRequiredConsents(agreed) };
      },
    );
    if (!result) {
      throw userNotFound();
    }
    return result;
  }

  // 탈퇴하지 않은 사용자만 바꾼다 (탈퇴와 겹쳐도 지운 닉네임이 되살아나지 않는다).
  async updateNickname(userId: string, nickname: string): Promise<UpdateProfileResponse> {
    const updated = await this.userRepository.updateNickname(parseUserId(userId), nickname);
    if (!updated) {
      throw userNotFound();
    }
    return { user: toAuthUser(updated) };
  }

<<<<<<< HEAD
  // 회원 탈퇴: 개인정보를 비우고, 모든 기기의 리프레시 토큰을 폐기하고, 마감 전 투표의 내 표를 지운다.
  // 모두 한 트랜잭션으로 묶어서, 하나라도 실패하면 모두 되돌린다 (다시 시도하면 처음부터 다시 탈퇴한다).
=======
  // 탈퇴하지 않은 사용자인지. 탈퇴해도 이미 받은 액세스 토큰은 만료될 때까지 통과하므로, 소켓을 연결할 때 확인한다.
  async isActive(userId: string): Promise<boolean> {
    const user = await this.userRepository.findById(parseUserId(userId));
    return user !== null && user.deletedAt === null;
  }

  // 회원 탈퇴: 들어가 있던 방에서 모두 나가고, 개인정보를 비우고, 모든 기기의 리프레시 토큰을 폐기한다.
  // 한 트랜잭션으로 묶어서, 하나라도 실패하면 모두 되돌린다 (다시 시도하면 처음부터 다시 탈퇴한다).
>>>>>>> origin/develop
  // 사용자 줄을 잠그므로, 탈퇴 도중 로그인 · 리프레시가 와도 탈퇴가 끝난 뒤 처리되어 새 토큰이 생기지 않는다.
  // 이미 받은 액세스 토큰은 1시간 안에 만료되고, 그동안의 /auth/me 는 404 가 된다.
  async withdraw(userId: string): Promise<void> {
    const id = parseUserId(userId);
    const isWithdrawn = await this.transactionRepository.run(
<<<<<<< HEAD
      async ({ userRepository, refreshTokenRepository, voteRepository }) => {
=======
      async ({ userRepository, refreshTokenRepository, roomRepository, roomMemberRepository }) => {
>>>>>>> origin/develop
        const user = await userRepository.lockActive(id);
        if (!user) {
          return false;
        }

        // 방을 먼저 잠그고 개인정보를 비운다. 순서를 바꾸면, 이 사용자가 보내는 중인 메시지와
        // 서로 상대가 잠근 줄을 기다리다 둘 중 하나가 실패할 수 있다 (교착 상태).
        const roomIds = await roomMemberRepository.findActiveRoomIds(user.id);
        for (const roomId of roomIds) {
          if (await roomRepository.lockActive(roomId)) {
            await leaveLockedRoom({ roomRepository, roomMemberRepository }, roomId, user.id);
          }
        }

        await userRepository.anonymize(user.id);
        await refreshTokenRepository.revokeAllForUser(user.id);
        // 아직 집계 중인(마감 전) 투표의 내 표는 지우고, 마감된 투표의 표는 결과가 바뀌지 않게 남긴다.
        await voteRepository.deleteOpenResponsesByUser(user.id);
        return true;
      },
    );
    if (!isWithdrawn) {
      throw userNotFound();
    }
  }
}
