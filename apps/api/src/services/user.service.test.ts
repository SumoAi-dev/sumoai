import { describe, expect, it, vi } from 'vitest';
import { REQUIRED_CONSENTS } from '#common/constants/consent.constant.ts';
import { HttpError } from '#common/errors/http-error.util.ts';
import {
  MemoryRefreshTokenRepository,
  MemoryTransactionRepository,
  MemoryUserConsentRepository,
  MemoryUserRepository,
} from '../test/memory-auth-repositories.util.ts';
import { createMemoryRoomRepositories } from '../test/memory-room-repositories.util.ts';
import { MemoryVoteRepository } from '../test/memory-vote-repository.util.ts';
import { UserService } from './user.service.ts';

async function setup() {
  const userRepository = new MemoryUserRepository();
  const userConsentRepository = new MemoryUserConsentRepository();
  const refreshTokenRepository = new MemoryRefreshTokenRepository();
  const { rooms, roomRepository, roomMemberRepository } = createMemoryRoomRepositories();
  const voteRepository = new MemoryVoteRepository(userRepository);
  const userService = new UserService({
    userRepository,
    transactionRepository: new MemoryTransactionRepository({
      userRepository,
      refreshTokenRepository,
      userConsentRepository,
      voteRepository,
      roomRepository,
      roomMemberRepository,
    }),
  });
  const user = await userRepository.create({
    provider: 'google',
    providerUserId: 'google-sub-1',
    nickname: '재영',
    email: 'jaeyoung@example.com',
    profileImageUrl: null,
  });
  return {
    userService,
    userRepository,
    refreshTokenRepository,
    voteRepository,
    roomRepository,
    rooms,
    userId: user.id.toString(),
  };
}

async function expectHttpError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(HttpError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe('UserService 탈퇴 여부', () => {
  it('탈퇴하기 전에는 true, 탈퇴한 뒤에는 false', async () => {
    const { userService, userId } = await setup();

    expect(await userService.isActive(userId)).toBe(true);
    await userService.withdraw(userId);
    expect(await userService.isActive(userId)).toBe(false);
  });

  it('정지된 사용자면 false', async () => {
    const { userService, userRepository, userId } = await setup();

    userRepository.users.get(Number(userId))!.suspendedAt = new Date();
    expect(await userService.isActive(userId)).toBe(false);
  });

  it('없는 사용자면 false', async () => {
    const { userService } = await setup();

    expect(await userService.isActive('999')).toBe(false);
  });
});

describe('UserService 약관 동의', () => {
  it('필수 약관의 현재 버전에 모두 동의하면 hasAgreedTerms 가 true', async () => {
    const { userService, userId } = await setup();

    const result = await userService.agreeConsents(userId, [...REQUIRED_CONSENTS]);

    expect(result).toEqual({ hasAgreedTerms: true });
  });

  it('같은 약관에 다시 동의해도 에러 없이 true (중복 저장하지 않음)', async () => {
    const { userService, userId } = await setup();

    await userService.agreeConsents(userId, [...REQUIRED_CONSENTS]);
    const again = await userService.agreeConsents(userId, [...REQUIRED_CONSENTS]);

    expect(again).toEqual({ hasAgreedTerms: true });
  });

  it('예전 버전의 약관이면 409 OUTDATED_TERMS', async () => {
    const { userService, userId } = await setup();
    const outdated = REQUIRED_CONSENTS.map((consent) => ({ ...consent, version: '2000-01-01' }));

    await expectHttpError(userService.agreeConsents(userId, outdated), 'OUTDATED_TERMS');
  });

  it('필수 약관 하나가 빠지면 400', async () => {
    const { userService, userId } = await setup();
    const onlyTerms = REQUIRED_CONSENTS.filter((consent) => consent.type === 'terms');

    await expectHttpError(userService.agreeConsents(userId, onlyTerms), 'REQUIRED_TERMS_MISSING');
  });
});

describe('UserService 닉네임 수정', () => {
  it('닉네임을 바꾸고 바뀐 사용자 정보를 돌려준다', async () => {
    const { userService, userId } = await setup();

    const result = await userService.updateNickname(userId, '새닉네임');

    expect(result.user).toMatchObject({ id: userId, nickname: '새닉네임' });
  });
});

describe('UserService 회원 탈퇴', () => {
  it('개인정보를 비우고 모든 리프레시 토큰을 폐기한다', async () => {
    const { userService, userRepository, refreshTokenRepository, userId } = await setup();
    const token = await refreshTokenRepository.create({
      userId: Number(userId),
      tokenHash: 'hash-1',
      expiresAt: new Date(Date.now() + 60_000),
    });

    await userService.withdraw(userId);

    const user = await userRepository.findById(Number(userId));
    expect(user).toMatchObject({
      nickname: null,
      email: null,
      providerUserId: null,
    });
    expect(user?.deletedAt).toBeInstanceOf(Date);
    expect(token.revokedAt).toBeInstanceOf(Date);
  });

  it('들어가 있던 방에서 모두 나가고, 방장이면 남은 멤버에게 넘긴다', async () => {
    const { userService, rooms, userId } = await setup();
    const id = Number(userId);
    rooms.set(1, { ownerId: id, memberIds: [id, 8, 9], isDeleted: false });
    rooms.set(2, { ownerId: 8, memberIds: [8, id], isDeleted: false });
    rooms.set(3, { ownerId: id, memberIds: [id], isDeleted: false });
    rooms.set(4, { ownerId: 8, memberIds: [8, 9], isDeleted: false });

    await userService.withdraw(userId);

    expect(Object.fromEntries(rooms)).toEqual({
      1: { ownerId: 8, memberIds: [8, 9], isDeleted: false },
      2: { ownerId: 8, memberIds: [8], isDeleted: false },
      3: { ownerId: id, memberIds: [], isDeleted: true },
      4: { ownerId: 8, memberIds: [8, 9], isDeleted: false },
    });
  });

  it('투표 마감과 같은 순서로 잠그도록, 방을 잠그기 전에 투표의 표를 먼저 지운다', async () => {
    const { userService, voteRepository, roomRepository, rooms, userId } = await setup();
    const id = Number(userId);
    rooms.set(1, { ownerId: id, memberIds: [id, 8], isDeleted: false });
    const deleteVotes = vi.spyOn(voteRepository, 'deleteOpenResponsesByUser');
    const lockRoom = vi.spyOn(roomRepository, 'lockActive');

    await userService.withdraw(userId);

    expect(deleteVotes).toHaveBeenCalledBefore(lockRoom);
  });

  it('탈퇴한 뒤 같은 구글 계정으로 찾으면 없다 (다시 가입할 수 있다)', async () => {
    const { userService, userRepository, userId } = await setup();

    await userService.withdraw(userId);

    await expect(userRepository.findByProvider('google', 'google-sub-1')).resolves.toBeNull();
  });

  it('탈퇴한 사용자는 닉네임을 바꿀 수 없다', async () => {
    const { userService, userId } = await setup();
    await userService.withdraw(userId);

    await expectHttpError(userService.updateNickname(userId, '다시'), 'USER_NOT_FOUND');
  });
});
