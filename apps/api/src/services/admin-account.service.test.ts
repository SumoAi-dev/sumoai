import { describe, expect, it, vi } from 'vitest';
import { REQUIRED_CONSENTS } from '#common/constants/consent.constant.ts';
import { verifyPassword } from '#common/utils/password.util.ts';
import {
  MemoryRefreshTokenRepository,
  MemoryTransactionRepository,
  MemoryUserConsentRepository,
  MemoryUserRepository,
} from '../test/memory-auth-repositories.util.ts';
import { AdminAccountService, type AdminAccountInput } from './admin-account.service.ts';

const EMAIL = 'admin@example.com';
const PASSWORD = 'password123';

function setup() {
  const userRepository = new MemoryUserRepository();
  const refreshTokenRepository = new MemoryRefreshTokenRepository();
  const userConsentRepository = new MemoryUserConsentRepository();
  const service = new AdminAccountService({
    userRepository,
    transactionRepository: new MemoryTransactionRepository({
      userRepository,
      refreshTokenRepository,
      userConsentRepository,
    }),
  });
  const confirmExisting = vi.fn<AdminAccountInput['confirmExisting']>(async () => true);
  const prepare = (input: Partial<AdminAccountInput> = {}) =>
    service.prepare({
      email: EMAIL,
      password: PASSWORD,
      name: '관리자',
      confirmExisting,
      ...input,
    });
  const createUser = (provider = 'email') =>
    userRepository.create({
      provider,
      providerUserId: null,
      nickname: '재영',
      email: EMAIL,
      profileImageUrl: null,
      passwordHash: 'old',
    });
  return {
    userRepository,
    refreshTokenRepository,
    userConsentRepository,
    confirmExisting,
    prepare,
    createUser,
  };
}

describe('AdminAccountService', () => {
  it('이미 동의한 약관은 다시 저장하지 않고, 빠진 약관만 동의로 남긴다', async () => {
    const { userConsentRepository, prepare, createUser } = setup();
    const user = await createUser();
    const [first, ...rest] = REQUIRED_CONSENTS;
    // 옛 버전에 동의한 것은 지금 버전에 동의한 것으로 치지 않는다
    const outdated = rest.map((consent) => ({ ...consent, version: '2000-01-01' }));
    userConsentRepository.consentsByUserId.set(user.id, [first!, ...outdated]);
    const createAgreed = vi.spyOn(userConsentRepository, 'createAgreed');

    await prepare();
    expect(createAgreed).toHaveBeenLastCalledWith(user.id, rest);

    // 비밀번호만 다시 정할 때는 저장할 약관이 없다
    await prepare();
    expect(createAgreed).toHaveBeenLastCalledWith(user.id, []);
  });

  it('없는 이메일이면 묻지 않고 만들고, 비밀번호는 해시로만 저장한다', async () => {
    const { userRepository, confirmExisting, prepare } = setup();

    expect(await prepare({ email: ' Admin@Example.com ' })).toBe('created');

    const admin = await userRepository.findByEmail(EMAIL);
    expect(admin).toMatchObject({ role: 'admin', nickname: '관리자', provider: 'email' });
    expect(admin?.passwordHash).not.toContain(PASSWORD);
    expect(await verifyPassword(PASSWORD, admin?.passwordHash ?? '')).toBe(true);
    expect(confirmExisting).not.toHaveBeenCalled();
  });

  it('이메일 계정이면 물어본 뒤 관리자로 바꾸고, 비밀번호를 바꾸고, 기존 로그인을 끊는다', async () => {
    const { userRepository, refreshTokenRepository, confirmExisting, prepare, createUser } =
      setup();
    const user = await createUser();
    const token = await refreshTokenRepository.create({
      userId: user.id,
      tokenHash: 'hash',
      expiresAt: new Date(),
    });

    expect(await prepare()).toBe('updated');

    const admin = await userRepository.findByEmail(EMAIL);
    expect(confirmExisting).toHaveBeenCalledWith('user');
    expect(admin).toMatchObject({ id: user.id, role: 'admin', nickname: '재영' });
    expect(await verifyPassword(PASSWORD, admin?.passwordHash ?? '')).toBe(true);
    expect(token.revokedAt).not.toBeNull();
  });

  it('아니라고 답하면 아무것도 바꾸지 않는다', async () => {
    const { userRepository, prepare, createUser } = setup();
    await createUser();

    expect(await prepare({ confirmExisting: async () => false })).toBe('cancelled');
    expect(await userRepository.findByEmail(EMAIL)).toMatchObject({
      role: 'user',
      passwordHash: 'old',
    });
  });

  it('Google 계정 · 정지된 계정이면 멈춘다', async () => {
    const google = setup();
    await google.createUser('google');
    await expect(google.prepare()).rejects.toThrow('Google');

    const suspended = setup();
    (await suspended.createUser()).suspendedAt = new Date();
    await expect(suspended.prepare()).rejects.toThrow('정지');
  });

  it('답을 기다리는 사이 정지되면 바꾸지 않는다', async () => {
    const { userRepository, prepare, createUser } = setup();
    const user = await createUser();
    const confirmExisting = async () => {
      user.suspendedAt = new Date();
      return true;
    };

    await expect(prepare({ confirmExisting })).rejects.toThrow('정지');
    expect(await userRepository.findByEmail(EMAIL)).toMatchObject({
      role: 'user',
      passwordHash: 'old',
    });
  });

  it('이메일 · 비밀번호 · 이름이 규칙에 맞지 않으면 만들지 않는다', async () => {
    const { userRepository, prepare } = setup();

    await expect(prepare({ email: 'admin' })).rejects.toThrow('ADMIN_EMAIL');
    await expect(prepare({ password: 'password' })).rejects.toThrow('ADMIN_PASSWORD');
    await expect(prepare({ name: '관' })).rejects.toThrow('ADMIN_NAME');
    expect(userRepository.users.size).toBe(0);
  });
});
