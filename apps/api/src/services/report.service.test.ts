import { describe, expect, it, vi } from 'vitest';
import { aiReportTargetId } from '#common/utils/report-target-id.util.ts';
import type { MessageRecord, NewReport, ReportRecord } from '#repositories';
import { MemoryUserRepository } from '../test/memory-auth-repositories.util.ts';
import { ReportService, type CreateReportInput } from './report.service.ts';
import { roomNotFound } from './room.service.ts';

const ROOM_ID = 1;
// 사용자 2가 쓴 메시지
const INPUT: CreateReportInput = {
  targetType: 'message',
  reason: 'spam',
  roomId: ROOM_ID,
  messageId: 13,
};

function message(id: number, senderId: number | null, content: string, roomId = ROOM_ID) {
  return {
    id,
    clientMessageId: null,
    roomId,
    senderType: senderId === null ? 'ai' : 'user',
    sender: senderId === null ? null : { id: senderId, nickname: '민지', profileImageUrl: null },
    type: 'text',
    content,
    createdAt: new Date(),
  } satisfies MessageRecord;
}

const MESSAGES = [
  message(11, 3, '하나'),
  message(12, null, 'AI 답'),
  message(13, 2, '광고'),
  message(14, 3, '넷'),
  message(20, 2, '다른 방', 2),
];

class MemoryReportRepository {
  readonly reports: ReportRecord[] = [];

  async findById(id: number) {
    return this.reports.find((report) => report.id === id) ?? null;
  }

  private findSame(reporterId: number, targetType: string, targetId: number) {
    return this.reports.find(
      (report) =>
        report.reporterId === reporterId &&
        report.targetType === targetType &&
        report.targetId === targetId,
    );
  }

  async findSameTarget(reporterId: number, targetType: string, targetId: number) {
    return this.findSame(reporterId, targetType, targetId) ?? null;
  }

  async listNewest() {
    return this.reports;
  }

  // DB 의 중복 불가처럼, 확인과 저장 사이에 다른 요청이 끼어들지 못하게 한 번에 한다.
  async create(input: NewReport): Promise<ReportRecord> {
    if (this.findSame(input.reporterId, input.targetType, input.targetId)) {
      throw new Error('duplicate key value violates unique constraint');
    }
    const report: ReportRecord = {
      id: this.reports.length + 1,
      ...input,
      status: 'open',
      createdAt: new Date(),
      reviewedAt: null,
    };
    this.reports.push(report);
    return report;
  }

  async markReviewed(id: number) {
    const report = await this.findById(id);
    if (report) report.status = 'reviewed';
    return report;
  }

  async findRoomTitles(ids: readonly number[]) {
    return new Map(ids.map((id) => [id, `방 ${id}`]));
  }

  // 어떤 메시지 id 든 사용자 2가 쓴 것으로 답한다.
  async findMessageSenderId() {
    return 2;
  }
}

// 사용자 1은 관리자, 2와 3은 닉네임이 같은 일반 사용자
async function setup() {
  const userRepository = Object.assign(new MemoryUserRepository(), {
    suspend: async (id: number) => {
      const user = await userRepository.lockActive(id);
      if (user) user.suspendedAt = new Date();
      return user;
    },
  });
  for (const [index, nickname] of ['관리자', '민지', '민지'].entries()) {
    await userRepository.create({
      provider: 'google',
      providerUserId: `sub-${index}`,
      nickname,
      email: `user${index + 1}@example.com`,
      profileImageUrl: null,
    });
  }
  const reportRepository = new MemoryReportRepository();
  const disconnectUser = vi.fn<(userId: string) => void>();
  const withdraw = vi.fn(async (userId: string) => userRepository.anonymize(Number(userId)));
  const reportService = new ReportService({
    env: { adminEmails: ['user1@example.com'] },
    reportRepository,
    messageRepository: {
      findByIds: async (ids) => MESSAGES.filter(({ id }) => ids.includes(id)),
      findByRoomId: async ({ roomId, beforeId = Infinity, limit }) =>
        MESSAGES.filter((row) => row.roomId === roomId && row.id < beforeId)
          .toReversed()
          .slice(0, limit),
      findAfter: async (roomId, afterId, limit) =>
        MESSAGES.filter((row) => row.roomId === roomId && row.id > afterId).slice(0, limit),
    },
    roomService: {
      assertMember: async (_userId, roomId) => {
        if (roomId !== ROOM_ID) throw roomNotFound();
      },
    },
    userRepository,
    refreshTokenRepository: { revokeAllForUser: async () => undefined },
    userService: { withdraw },
    socketProvider: { disconnectUser },
  });
  // 처분 대상이 정해진 신고
  const addReportOnUser2 = () =>
    reportRepository.create({
      reporterId: 3,
      roomId: null,
      targetType: 'message',
      targetId: 10,
      snapshot: { target: { content: '광고' }, before: [], after: [] },
      reason: 'spam',
      reportedUserId: 2,
    });
  return {
    reportService,
    reportRepository,
    userRepository,
    disconnectUser,
    withdraw,
    addReportOnUser2,
  };
}

describe('ReportService 신고 접수', () => {
  it('저장된 메시지에서 작성자와 앞뒤 대화를 읽고, 그 사람을 정지할 수 있다', async () => {
    const { reportService, disconnectUser } = await setup();
    const { id } = await reportService.create('3', INPUT);

    const detail = await reportService.get('1', id);
    expect(detail.reportedUser?.id).toBe('2');
    expect(detail.snapshot).toMatchObject({
      target: { id: 13, author: '민지', content: '광고' },
      before: [
        { author: '민지', content: '하나' },
        { author: 'AI', content: 'AI 답' },
      ],
      after: [{ author: '민지', content: '넷' }],
    });
    await reportService.suspend('1', id);
    expect(disconnectUser).toHaveBeenCalledWith('2');
  });

  it('다른 방 메시지 · 없는 메시지 · 내 메시지 · 내가 없는 방은 신고할 수 없다', async () => {
    const { reportService, reportRepository } = await setup();
    const report = (change: { messageId?: number; roomId?: number }) =>
      reportService.create('3', { ...INPUT, ...change });

    await expect(report({ messageId: 20 })).rejects.toMatchObject({ code: 'MESSAGE_NOT_FOUND' });
    await expect(report({ messageId: 99 })).rejects.toMatchObject({ code: 'MESSAGE_NOT_FOUND' });
    await expect(report({ messageId: 11 })).rejects.toMatchObject({ status: 400 });
    await expect(report({ roomId: 2, messageId: 20 })).rejects.toMatchObject({
      code: 'ROOM_NOT_FOUND',
    });
    expect(reportRepository.reports).toHaveLength(0);
  });

  it('AI 답변 신고는 처분 대상이 없다', async () => {
    const { reportService } = await setup();
    const inChat = await reportService.create('3', { ...INPUT, messageId: 12 });
    const inPanel = await reportService.create('3', {
      targetType: 'ai_message',
      reason: 'other',
      roomId: ROOM_ID,
      clientTargetId: 'ai-1',
      content: '이상한 답',
      before: [],
      after: [],
    });

    for (const { id } of [inChat, inPanel]) {
      const detail = await reportService.get('1', id);
      expect(detail).toMatchObject({ targetType: 'ai_message', reportedUser: null });
      await expect(reportService.suspend('1', id)).rejects.toMatchObject({ status: 400 });
    }
  });

  it('같은 신고가 동시에 와도 하나만 저장하고 나머지는 409', async () => {
    const { reportService, reportRepository } = await setup();
    const results = await Promise.allSettled([
      reportService.create('3', INPUT),
      reportService.create('3', INPUT),
    ]);

    expect(results.map((result) => result.status).toSorted()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((result) => result.status === 'rejected')?.reason).toMatchObject({
      status: 409,
      code: 'REPORT_ALREADY_EXISTS',
    });
    expect(reportRepository.reports).toHaveLength(1);
  });

  it('비슷한 말풍선 id 가 같은 대상으로 겹치지 않는다', () => {
    const first = aiReportTargetId(1, 'Aa');
    expect(first).not.toBe(aiReportTargetId(1, 'BB'));
    expect(first).toBe(aiReportTargetId(1, 'Aa'));
    expect(Number.isSafeInteger(first)).toBe(true);
  });
});

describe('ReportService 처분', () => {
  it('정지하면 채팅 연결을 끊는다', async () => {
    const { reportService, disconnectUser, addReportOnUser2 } = await setup();
    const { id } = await addReportOnUser2();

    const detail = await reportService.suspend('1', String(id));
    expect(detail).toMatchObject({ status: 'reviewed', reportedUser: { isSuspended: true } });
    expect(disconnectUser).toHaveBeenCalledWith('2');
  });

  it('탈퇴 뒤 확인 완료가 실패해도 연결을 끊고, 다시 시도하면 끝난다', async () => {
    const { reportService, reportRepository, disconnectUser, withdraw, addReportOnUser2 } =
      await setup();
    const { id } = await addReportOnUser2();
    vi.spyOn(reportRepository, 'markReviewed').mockRejectedValueOnce(new Error('db 오류'));

    await expect(reportService.withdrawReported('1', String(id))).rejects.toThrow('db 오류');
    expect(disconnectUser).toHaveBeenCalledWith('2');

    const detail = await reportService.withdrawReported('1', String(id));
    expect(detail).toMatchObject({ status: 'reviewed', reportedUser: { isWithdrawn: true } });
    expect(withdraw).toHaveBeenCalledTimes(1);
  });

  it('관리자 이메일로 직접 가입한 사람은 관리자가 아니다', async () => {
    const { reportService, userRepository } = await setup();
    const user = await userRepository.create({
      provider: 'email',
      providerUserId: 'user1@example.com',
      nickname: '가짜',
      email: 'user1@example.com',
      profileImageUrl: null,
    });
    await expect(reportService.list(String(user.id))).rejects.toMatchObject({ status: 403 });
  });

  it('신고가 여러 건이어도 사용자와 방은 한 번에 모아 조회한다', async () => {
    const { reportService, reportRepository, userRepository } = await setup();
    await reportService.create('3', INPUT);
    await reportService.create('3', { ...INPUT, messageId: 12 });
    const findByIds = vi.spyOn(userRepository, 'findByIds');
    const findRoomTitles = vi.spyOn(reportRepository, 'findRoomTitles');

    const reports = await reportService.list('1');
    expect(reports).toMatchObject([
      { reporterNickname: '민지', reportedNickname: '민지', roomTitle: '방 1' },
      { reporterNickname: '민지', reportedNickname: 'AI', roomTitle: '방 1' },
    ]);
    expect(findByIds.mock.calls).toEqual([[[3, 2]]]);
    expect(findRoomTitles.mock.calls).toEqual([[[1]]]);
  });

  it('관리자가 아니면 403', async () => {
    const { reportService, addReportOnUser2 } = await setup();
    const { id } = await addReportOnUser2();

    await expect(reportService.suspend('3', String(id))).rejects.toMatchObject({ status: 403 });
  });
});
