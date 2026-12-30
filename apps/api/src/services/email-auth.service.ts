import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import {
  EMAIL_CODE_LENGTH,
  normalizeEmail,
  type LoginResponse,
  type SignupCodeResponse,
  type SignupRequest,
  type VerifySignupCodeResponse,
} from '@sumo-ai/shared';
import { HttpError } from '#common/errors/http-error.util.ts';
import { AttemptLimiter } from '#common/utils/attempt-limiter.util.ts';
import { assertRequiredConsents } from '#common/utils/consent.util.ts';
import { EMAIL_PROVIDER, emailConflict } from '#common/utils/email-conflict.util.ts';
import { maskEmail } from '#common/utils/mask-email.util.ts';
import { hashPassword, verifyPassword } from '#common/utils/password.util.ts';
import type { MailProvider, TokenProvider } from '#providers';
import type {
  EmailCodeRepository,
  TransactionRunner,
  User,
  UserConsentRepository,
  UserRepository,
} from '#repositories';
import type { AuthService } from './auth.service.ts';

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;

const CODE_TTL_MS = 10 * MINUTE_MS;
const CODE_RESEND_MS = 60 * SECOND_MS;
const CODE_MAX_ATTEMPTS = 5;
// 인증을 마친 뒤 약관을 읽고 가입을 끝낼 때까지의 시간
const SIGNUP_TOKEN_TTL_MS = 30 * MINUTE_MS;

// 트랜잭션 안에서 쓰는 저장소 메서드
type EmailAuthTransactionRepositories = {
  userRepository: Pick<UserRepository, 'findByEmail' | 'create'>;
  userConsentRepository: Pick<UserConsentRepository, 'createAgreed'>;
  emailCodeRepository: Pick<
    EmailCodeRepository,
    'lock' | 'lockByTokenHash' | 'updateAttempts' | 'markVerified' | 'delete'
  >;
};

type Deps = {
  authService: Pick<AuthService, 'issueLogin'>;
  mailProvider: Pick<MailProvider, 'sendSignupCode'>;
  tokenProvider: Pick<TokenProvider, 'hashEmailCode' | 'issueOneTimeToken' | 'hashOneTimeToken'>;
  userRepository: Pick<UserRepository, 'findByEmail'>;
  emailCodeRepository: Pick<EmailCodeRepository, 'issue' | 'deleteByEmail'>;
  transactionRepository: TransactionRunner<EmailAuthTransactionRepositories>;
};

// 인증번호 확인 결과. 트랜잭션 안에서 에러를 던지면 틀린 횟수까지 되돌려지므로, 커밋한 뒤에 에러를 던진다.
type VerifyResult =
  { kind: 'verified'; token: string } | { kind: 'wrong'; remaining: number } | { kind: 'expired' };

function codeExpired() {
  return new HttpError(410, 'EMAIL_CODE_EXPIRED', '인증번호가 만료됐어요. 다시 보내 주세요.');
}

// 관리자 로그인 기록. 비밀번호와 토큰은 남기지 않는다.
function logAdminLogin(result: '성공' | '실패' | '잠김', email: string, ip: string) {
  console.info(`[admin-login] ${new Date().toISOString()} ${result} ${maskEmail(email)} ${ip}`);
}

function isSameHash(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

// 이메일 + 비밀번호 로그인과 회원가입 (인증번호 보내기 → 확인 → 가입)
export class EmailAuthService {
  private readonly authService: Deps['authService'];
  private readonly mailProvider: Deps['mailProvider'];
  private readonly tokenProvider: Deps['tokenProvider'];
  private readonly userRepository: Deps['userRepository'];
  private readonly emailCodeRepository: Deps['emailCodeRepository'];
  private readonly transactionRepository: Deps['transactionRepository'];

  // 한 곳에서 같은 이메일로 5번 틀리면 10분 동안 막는다.
  private readonly loginByIp = new AttemptLimiter({ maxAttempts: 5, windowMs: 10 * MINUTE_MS });
  // 관리자 계정은 30분 동안 막는다. 일반 잠금(10분)이 풀린 뒤에도 429 를 주면 관리자 이메일인지 알 수 있으므로,
  // 그때부터는 비밀번호가 틀렸을 때와 똑같이 답한다. (맞는 비밀번호를 넣어도 30분이 지나야 로그인된다)
  private readonly adminLoginByIp = new AttemptLimiter({
    maxAttempts: 5,
    windowMs: 30 * MINUTE_MS,
  });
  // 한 곳에서 이메일을 바꿔 가며 대입하는 것도 막는다. 여럿이 같은 와이파이를 쓸 수 있어 넉넉히 둔다.
  private readonly loginAttemptsByIp = new AttemptLimiter({
    maxAttempts: 100,
    windowMs: 10 * MINUTE_MS,
  });
  // 여러 곳에서 나눠 시도하는 것도 막는다. 남이 일부러 틀려서 주인을 잠그기 어렵게 넉넉히 둔다.
  private readonly loginByEmail = new AttemptLimiter({ maxAttempts: 50, windowMs: HOUR_MS });
  // 남의 메일함에 인증번호를 계속 보내거나, 번호를 계속 새로 받아 대입하지 못하게 한다.
  private readonly codeByIp = new AttemptLimiter({ maxAttempts: 30, windowMs: HOUR_MS });
  private readonly codeByEmail = new AttemptLimiter({ maxAttempts: 10, windowMs: HOUR_MS });

  // 없는 이메일일 때 비교할 가짜 값. 아무도 모르는 무작위 비밀번호로 만든다.
  private readonly dummyHash = hashPassword(randomBytes(32).toString('base64'));

  constructor({
    authService,
    mailProvider,
    tokenProvider,
    userRepository,
    emailCodeRepository,
    transactionRepository,
  }: Deps) {
    this.authService = authService;
    this.mailProvider = mailProvider;
    this.tokenProvider = tokenProvider;
    this.userRepository = userRepository;
    this.emailCodeRepository = emailCodeRepository;
    this.transactionRepository = transactionRepository;
  }

  // 없는 이메일 · 틀린 비밀번호 · 구글 계정을 모두 같은 에러로 답하고, 걸리는 시간도 비슷하게 맞춘다.
  // 그래야 응답을 보고 어떤 이메일이 가입돼 있는지 알아낼 수 없다.
  async login(rawEmail: string, password: string, ip: string): Promise<LoginResponse> {
    const email = normalizeEmail(rawEmail);
    const ipKey = JSON.stringify([email, ip]);
    // 비밀번호를 확인하기 전에 먼저 세야, 한꺼번에 여러 번 보내도 횟수를 넘길 수 없다
    this.loginAttemptsByIp.consume(ip);
    this.loginByIp.consume(ipKey);
    this.loginByEmail.consume(email);

    const user = await this.userRepository.findByEmail(email);
    const passwordHash = user?.passwordHash ?? null;
    const isAdmin = user?.role === 'admin';
    const isAdminLocked = isAdmin && !this.adminLoginByIp.tryConsume(ipKey);

    // 잠겨 있어도 비밀번호를 계산해서 걸리는 시간을 맞춘다
    const isCorrect = await verifyPassword(password, passwordHash ?? (await this.dummyHash));
    if (!user || passwordHash === null || !isCorrect || isAdminLocked) {
      if (isAdmin) {
        logAdminLogin(isAdminLocked ? '잠김' : '실패', email, ip);
      }
      throw new HttpError(401, 'LOGIN_FAILED', '이메일 또는 비밀번호가 맞지 않아요.');
    }

    this.loginByIp.reset(ipKey);
    this.adminLoginByIp.reset(ipKey);
    this.loginByEmail.reset(email);
    const response = await this.authService.issueLogin(user, passwordHash);
    if (isAdmin) {
      logAdminLogin('성공', email, ip);
    }
    return response;
  }

  // 가입할 이메일로 6자리 인증번호를 보낸다. 이미 가입된 이메일이면 보내지 않고 409 로 알린다.
  async sendSignupCode(rawEmail: string, ip: string): Promise<SignupCodeResponse> {
    const email = normalizeEmail(rawEmail);
    this.codeByIp.consume(ip);
    this.codeByEmail.consume(email);

    const owner = await this.userRepository.findByEmail(email);
    if (owner) {
      throw emailConflict(owner, 'email');
    }

    const code = randomInt(0, 10 ** EMAIL_CODE_LENGTH)
      .toString()
      .padStart(EMAIL_CODE_LENGTH, '0');
    const now = Date.now();
    const isIssued = await this.emailCodeRepository.issue({
      email,
      purpose: 'signup',
      codeHash: this.tokenProvider.hashEmailCode({ email, purpose: 'signup', code }),
      sentAt: new Date(now),
      expiresAt: new Date(now + CODE_TTL_MS),
      resendableSentAt: new Date(now - CODE_RESEND_MS),
    });
    if (!isIssued) {
      throw new HttpError(429, 'TOO_MANY_REQUESTS', '잠시 후 다시 시도해 주세요.');
    }

    try {
      await this.mailProvider.sendSignupCode(email, code);
    } catch (error) {
      // 메일이 가지 않았으면 60초를 기다리지 않고 바로 다시 보낼 수 있게 한다
      await this.emailCodeRepository.deleteByEmail(email, 'signup');
      throw error;
    }
    return { expiresIn: CODE_TTL_MS / SECOND_MS, resendIn: CODE_RESEND_MS / SECOND_MS };
  }

  // 인증번호가 맞으면 가입할 때 쓸 확인표를 준다. 5번 틀리면 그 번호는 맞게 넣어도 쓸 수 없다.
  async verifySignupCode(rawEmail: string, code: string): Promise<VerifySignupCodeResponse> {
    const email = normalizeEmail(rawEmail);
    const codeHash = this.tokenProvider.hashEmailCode({ email, purpose: 'signup', code });

    const result = await this.transactionRepository.run<VerifyResult>(
      async ({ emailCodeRepository }) => {
        const record = await emailCodeRepository.lock(email, 'signup');
        // 한 번 맞히면 expiresAt 이 확인표의 시각(30분)으로 바뀌므로, 번호는 보낸 시각으로 만료를 정한다
        if (
          !record ||
          record.attempts >= CODE_MAX_ATTEMPTS ||
          record.sentAt.getTime() + CODE_TTL_MS <= Date.now()
        ) {
          return { kind: 'expired' };
        }
        if (!isSameHash(record.codeHash, codeHash)) {
          const attempts = record.attempts + 1;
          await emailCodeRepository.updateAttempts(record.id, attempts);
          const remaining = CODE_MAX_ATTEMPTS - attempts;
          return remaining > 0 ? { kind: 'wrong', remaining } : { kind: 'expired' };
        }
        const { token, tokenHash } = this.tokenProvider.issueOneTimeToken();
        await emailCodeRepository.markVerified(
          record.id,
          tokenHash,
          new Date(Date.now() + SIGNUP_TOKEN_TTL_MS),
        );
        return { kind: 'verified', token };
      },
    );

    if (result.kind === 'expired') {
      throw codeExpired();
    }
    if (result.kind === 'wrong') {
      const message = `인증번호가 맞지 않아요. (남은 횟수 ${result.remaining}번)`;
      throw new HttpError(400, 'EMAIL_CODE_INVALID', message, [{ field: 'code', reason: message }]);
    }
    return { signupToken: result.token };
  }

  // 확인표가 가리키는 이메일로 가입하고 바로 로그인한다.
  // 사용자 · 약관 동의 저장과 확인표 지우기를 한 트랜잭션으로 묶어서, 모두 되거나 모두 안 된다.
  async signup({ signupToken, name, password, consents }: SignupRequest): Promise<LoginResponse> {
    assertRequiredConsents(consents);
    const tokenHash = this.tokenProvider.hashOneTimeToken(signupToken);
    // 저장에 실패했을 때 어떤 이메일이 겹쳤는지 다시 찾는 데 쓴다
    let signupEmail: string | null = null;

    let user: User;
    try {
      user = await this.transactionRepository.run(
        async ({ userRepository, userConsentRepository, emailCodeRepository }) => {
          const record = await emailCodeRepository.lockByTokenHash(tokenHash, 'signup');
          if (!record || record.expiresAt.getTime() <= Date.now()) {
            throw new HttpError(
              401,
              'SIGNUP_TOKEN_INVALID',
              '시간이 지나 처음부터 다시 해 주세요.',
            );
          }
          signupEmail = record.email;
          const owner = await userRepository.findByEmail(record.email);
          if (owner) {
            throw emailConflict(owner, 'email');
          }

          const created = await userRepository.create({
            provider: EMAIL_PROVIDER,
            // 비워 둔다. 이메일을 넣으면 'seed-' 로 시작하는 이메일이 개발용 로그인 대상으로 보인다.
            providerUserId: null,
            nickname: name.trim(),
            email: record.email,
            profileImageUrl: null,
            passwordHash: await hashPassword(password),
          });
          await userConsentRepository.createAgreed(created.id, consents);
          await emailCodeRepository.delete(record.id);
          return created;
        },
      );
    } catch (error) {
      // 확인한 뒤 저장하기 전에 구글 가입이 같은 이메일을 먼저 썼으면(email 은 중복 불가) 409 로 바꾼다
      const owner =
        error instanceof HttpError || signupEmail === null
          ? null
          : await this.userRepository.findByEmail(signupEmail);
      throw owner ? emailConflict(owner, 'email') : error;
    }
    return this.authService.issueLogin(user);
  }
}
