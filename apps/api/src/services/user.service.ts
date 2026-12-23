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
  User,
  UserConsentRepository,
  UserRepository,
} from '#repositories';

// 테스트에서 메모리 저장소를 넣을 수 있게 쓰는 메서드만 받는다.
type Deps = {
  userRepository: Pick<UserRepository, 'findById' | 'updateNickname' | 'anonymize'>;
  userConsentRepository: Pick<UserConsentRepository, 'findAgreedByUserId' | 'createAgreed'>;
  refreshTokenRepository: Pick<RefreshTokenRepository, 'revokeAllForUser'>;
};

function userNotFound() {
  return new HttpError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
}

// 내 정보: 약관 동의 저장 · 닉네임 수정 · 회원 탈퇴
export class UserService {
  private readonly userRepository: Deps['userRepository'];
  private readonly userConsentRepository: Deps['userConsentRepository'];
  private readonly refreshTokenRepository: Deps['refreshTokenRepository'];

  constructor({ userRepository, userConsentRepository, refreshTokenRepository }: Deps) {
    this.userRepository = userRepository;
    this.userConsentRepository = userConsentRepository;
    this.refreshTokenRepository = refreshTokenRepository;
  }

  // 약관 동의 저장. 앱이 보여 준 약관이 지금 버전과 같아야 하고, 필수 약관이 모두 있어야 한다.
  async agreeConsents(
    userId: string,
    consents: AgreeConsentsRequest['consents'],
  ): Promise<AgreeConsentsResponse> {
    const user = await this.findActiveUser(userId);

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
      throw new HttpError(400, 'VALIDATION_ERROR', '필수 약관에 모두 동의해야 합니다.');
    }

    await this.userConsentRepository.createAgreed(user.id, consents);

    const agreed = await this.userConsentRepository.findAgreedByUserId(user.id);
    return { hasAgreedTerms: hasAgreedRequiredConsents(agreed) };
  }

  async updateNickname(userId: string, nickname: string): Promise<UpdateProfileResponse> {
    const user = await this.findActiveUser(userId);
    const updated = await this.userRepository.updateNickname(user.id, nickname);
    if (!updated) {
      throw userNotFound();
    }
    return { user: toAuthUser(updated) };
  }

  // 회원 탈퇴: 개인정보를 비우고, 모든 기기의 리프레시 토큰을 폐기한다.
  // 이미 받은 액세스 토큰은 1시간 안에 만료되고, 그동안의 /auth/me 는 404 가 된다.
  async withdraw(userId: string): Promise<void> {
    const user = await this.findActiveUser(userId);
    await this.userRepository.anonymize(user.id);
    await this.refreshTokenRepository.revokeAllForUser(user.id);
  }

  private async findActiveUser(userId: string): Promise<User> {
    const user = await this.userRepository.findById(parseUserId(userId));
    if (!user || user.deletedAt !== null) {
      throw userNotFound();
    }
    return user;
  }
}
