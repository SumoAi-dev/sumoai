import { describe, expect, it, vi } from 'vitest';
import type { CreateReportRequest } from '@sumo-ai/shared';
import { reportTargetId } from '#common/utils/report-target-id.util.ts';
import type { CreateReportInput, ReportRecord } from '#repositories';
import { MemoryUserRepository } from '../test/memory-auth-repositories.util.ts';
import { ReportService } from './report.service.ts';

const INPUT: CreateReportRequest = {
  targetType: 'message',
  reason: 'spam',
  roomTitle: '방',
  clientTargetId: 'm1',
  author: '민지',
  content: '광고',
  before: [],
  after: [],
};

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
  async create(input: CreateReportInput): Promise<ReportRecord> {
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

  async findRoomIdByTitle() {
    return null;
  }

  async findRoomTitle() {
    return null;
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
  return { reportService, reportRepository, disconnectUser, withdraw, addReportOnUser2 };
}

describe('ReportService 신고 접수', () => {
  it('닉네임만으로 처분 대상을 정하지 않고, 처분도 막는다', async () => {
    const { reportService, withdraw } = await setup();
    const { id } = await reportService.create('3', INPUT);

    const detail = await reportService.get('1', id);
    expect(detail.reportedUser).toBeNull();
    expect(detail.reportedNickname).toBe('민지');
    await expect(reportService.suspend('1', id)).rejects.toMatchObject({ status: 400 });
    await expect(reportService.withdrawReported('1', id)).rejects.toMatchObject({ status: 400 });
    expect(withdraw).not.toHaveBeenCalled();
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

  it('비슷한 메시지 id 가 같은 대상으로 겹치지 않는다', () => {
    const first = reportTargetId('message', '방', 'Aa');
    expect(first).not.toBe(reportTargetId('message', '방', 'BB'));
    expect(first).toBe(reportTargetId('message', '방', 'Aa'));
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

  it('관리자가 아니면 403', async () => {
    const { reportService, addReportOnUser2 } = await setup();
    const { id } = await addReportOnUser2();

    await expect(reportService.suspend('3', String(id))).rejects.toMatchObject({ status: 403 });
  });
});
