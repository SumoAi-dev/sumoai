import {
  EMAIL_INVALID_MESSAGE,
  getNicknameProblem,
  isValidEmail,
  isValidPassword,
  normalizeEmail,
  PASSWORD_RULE_MESSAGE,
  REQUIRED_CONSENTS,
} from '@sumo-ai/shared';
import { EMAIL_PROVIDER } from '#common/utils/email-conflict.util.ts';
import { hashPassword } from '#common/utils/password.util.ts';
import type {
  RefreshTokenRepository,
  TransactionRunner,
  UserConsentRepository,
  UserRepository,
} from '#repositories';

type AdminTransactionRepositories = {
  userRepository: Pick<UserRepository, 'create' | 'lockActive' | 'makeAdmin'>;
  userConsentRepository: Pick<UserConsentRepository, 'createAgreed' | 'findAgreedByUserId'>;
  refreshTokenRepository: Pick<RefreshTokenRepository, 'revokeAllForUser'>;
};

type Deps = {
  userRepository: Pick<UserRepository, 'findByEmail'>;
  transactionRepository: TransactionRunner<AdminTransactionRepositories>;
};

export type AdminAccountInput = {
  email: string;
  password: string;
  name: string;
  // 이미 있는 계정을 관리자로 바꾸거나 비밀번호를 다시 정하기 전에 물어본다
  confirmExisting: (role: 'user' | 'admin') => Promise<boolean>;
};

// 관리자 계정을 만든다. seed:admin 스크립트만 쓰고, API 로는 열지 않는다.
export class AdminAccountService {
  private readonly userRepository: Deps['userRepository'];
  private readonly transactionRepository: Deps['transactionRepository'];

  constructor({ userRepository, transactionRepository }: Deps) {
    this.userRepository = userRepository;
    this.transactionRepository = transactionRepository;
  }

  async prepare(input: AdminAccountInput): Promise<'created' | 'updated' | 'cancelled'> {
    const email = normalizeEmail(input.email);
    if (!isValidEmail(email)) {
      throw new Error(`ADMIN_EMAIL: ${EMAIL_INVALID_MESSAGE}`);
    }
    if (!isValidPassword(input.password)) {
      throw new Error(`ADMIN_PASSWORD: ${PASSWORD_RULE_MESSAGE}`);
    }

    const existing = await this.userRepository.findByEmail(email);
    if (existing && existing.provider !== EMAIL_PROVIDER) {
      throw new Error('ADMIN_EMAIL: Google 로 가입된 이메일은 관리자로 만들 수 없습니다.');
    }
    if (existing?.suspendedAt) {
      throw new Error('ADMIN_EMAIL: 이용이 정지된 계정은 관리자로 만들 수 없습니다.');
    }
    // 이미 있는 계정의 이름은 바꾸지 않으므로 새로 만들 때만 검사한다
    const name = input.name.trim();
    if (!existing && getNicknameProblem(name) !== null) {
      throw new Error('ADMIN_NAME: 이름은 2~10자, 한글 · 영문 · 숫자로 정해 주세요.');
    }
    if (existing && !(await input.confirmExisting(existing.role))) {
      return 'cancelled';
    }

    const passwordHash = await hashPassword(input.password);
    await this.transactionRepository.run(
      async ({ userRepository, userConsentRepository, refreshTokenRepository }) => {
        const user = existing
          ? await userRepository.lockActive(existing.id)
          : await userRepository.create({
              provider: EMAIL_PROVIDER,
              providerUserId: null,
              nickname: name,
              email,
              profileImageUrl: null,
            });
        if (!user) {
          throw new Error('그사이 탈퇴한 계정입니다. 다시 실행해 주세요.');
        }
        // 위에서 확인한 뒤 답을 기다리는 사이 정지됐을 수 있다
        if (user.suspendedAt) {
          throw new Error('그사이 정지된 계정입니다. 관리자로 만들 수 없습니다.');
        }
        await userRepository.makeAdmin(user.id, passwordHash);
        // 약관 화면을 거치지 않으므로 지금 동의한 것으로 남긴다. 이미 동의한 약관은 원래 동의한 시각을 지키려고 뺀다.
        const agreed = await userConsentRepository.findAgreedByUserId(user.id);
        const missing = REQUIRED_CONSENTS.filter(
          ({ type, version }) =>
            !agreed.some((consent) => consent.type === type && consent.version === version),
        );
        await userConsentRepository.createAgreed(user.id, missing);
        // 옛 비밀번호로 로그인해 둔 기기는 끊는다. 이미 받은 액세스 토큰은 비밀번호 지문이 달라져
        // API 요청과 새 소켓 연결에서 바로 막힌다. 이미 연결된 소켓은 토큰이 만료될 때 끊긴다.
        await refreshTokenRepository.revokeAllForUser(user.id);
      },
    );
    return existing ? 'updated' : 'created';
  }
}
