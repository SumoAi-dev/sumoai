import type {
  AdminReportDetail,
  AdminReportListItem,
  CreateReportRequest,
  CreateReportResponse,
  ReportSnapshot,
} from '@sumo-ai/shared';
import { HttpError } from '#common/errors/http-error.util.ts';
import { reportTargetId } from '#common/utils/report-target-id.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type { Env } from '#common/config/env.ts';
import type { SocketProvider } from '#providers';
import type { ReportRecord, ReportRepository, UserRepository } from '#repositories';
import type { RefreshTokenRepository } from '#repositories';
import type { UserService } from './user.service.ts';

type Deps = {
  env: Pick<Env, 'adminEmails'>;
  reportRepository: Pick<
    ReportRepository,
    | 'findById'
    | 'findSameTarget'
    | 'listNewest'
    | 'create'
    | 'markReviewed'
    | 'findRoomIdByTitle'
    | 'findRoomTitle'
    | 'findMessageSenderId'
  >;
  userRepository: Pick<UserRepository, 'findById' | 'suspend'>;
  refreshTokenRepository: Pick<RefreshTokenRepository, 'revokeAllForUser'>;
  userService: Pick<UserService, 'withdraw'>;
  socketProvider: Pick<SocketProvider, 'disconnectUser'>;
};

function reportNotFound() {
  return new HttpError(404, 'REPORT_NOT_FOUND', '신고를 찾을 수 없습니다.');
}

function reportAlreadyExists() {
  return new HttpError(409, 'REPORT_ALREADY_EXISTS', '이미 신고한 메시지입니다.');
}

function previewOf(snapshot: ReportSnapshot): string {
  return snapshot.target.content?.trim() || '(내용 없음)';
}

export class ReportService {
  private readonly env: Deps['env'];
  private readonly reportRepository: Deps['reportRepository'];
  private readonly userRepository: Deps['userRepository'];
  private readonly refreshTokenRepository: Deps['refreshTokenRepository'];
  private readonly userService: Deps['userService'];
  private readonly socketProvider: Deps['socketProvider'];

  constructor({
    env,
    reportRepository,
    userRepository,
    refreshTokenRepository,
    userService,
    socketProvider,
  }: Deps) {
    this.env = env;
    this.reportRepository = reportRepository;
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
    this.userService = userService;
    this.socketProvider = socketProvider;
  }

  // 로그인한 사람이 메시지 또는 AI 답변을 신고한다. 같은 대상은 한 번만 받는다.
  async create(userId: string, input: CreateReportRequest): Promise<CreateReportResponse> {
    const reporterId = parseUserId(userId);
    const targetId = reportTargetId(input.targetType, input.roomTitle, input.clientTargetId);
    const findExisting = () =>
      this.reportRepository.findSameTarget(reporterId, input.targetType, targetId);
    if (await findExisting()) {
      throw reportAlreadyExists();
    }

    const roomId = await this.reportRepository.findRoomIdByTitle(input.roomTitle);

    const snapshot: ReportSnapshot = {
      target: { id: input.clientTargetId, content: input.content, author: input.author },
      before: input.before,
      after: input.after,
      roomTitle: input.roomTitle,
      clientTargetId: input.clientTargetId,
    };

    try {
      const created = await this.reportRepository.create({
        reporterId,
        roomId,
        targetType: input.targetType,
        targetId,
        snapshot,
        reason: input.reason,
        // 앱이 보낸 이름만으로는 누가 썼는지 확인할 수 없어 처분 대상을 비워 둔다.
        // TODO: 앱 채팅이 서버 메시지 id 를 쓰면, 그 메시지의 senderId 를 넣는다.
        reportedUserId: null,
      });
      return { id: String(created.id) };
    } catch (error) {
      // 같은 신고가 동시에 오면 둘 다 위 확인을 통과하고 한쪽이 중복 불가에 걸린다.
      if (await findExisting()) {
        throw reportAlreadyExists();
      }
      throw error;
    }
  }

  async list(adminUserId: string): Promise<AdminReportListItem[]> {
    await this.requireAdmin(adminUserId);
    const reports = await this.reportRepository.listNewest();
    return Promise.all(reports.map((report) => this.toListItem(report)));
  }

  async get(adminUserId: string, reportId: string): Promise<AdminReportDetail> {
    await this.requireAdmin(adminUserId);
    return this.toDetail(await this.requireReport(reportId));
  }

  async review(adminUserId: string, reportId: string): Promise<AdminReportDetail> {
    await this.requireAdmin(adminUserId);
    const report = await this.requireReport(reportId);
    const reviewed = await this.reportRepository.markReviewed(report.id);
    if (!reviewed) {
      throw reportNotFound();
    }
    return this.toDetail(reviewed);
  }

  // 피신고자를 일시 정지하고 리프레시 토큰 · 채팅 연결을 끊은 뒤 신고를 확인 완료로 바꾼다.
  async suspend(adminUserId: string, reportId: string): Promise<AdminReportDetail> {
    await this.requireAdmin(adminUserId);
    const report = await this.requireReport(reportId);
    const reportedUserId = await this.resolveReportedUserId(report);
    if (reportedUserId === null) {
      throw new HttpError(400, 'VALIDATION_FAILED', '처분할 사용자가 없습니다.');
    }
    if (reportedUserId === parseUserId(adminUserId)) {
      throw new HttpError(400, 'VALIDATION_FAILED', '자기 자신은 정지할 수 없습니다.');
    }
    const suspended = await this.userRepository.suspend(reportedUserId);
    if (!suspended) {
      throw new HttpError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.');
    }
    this.socketProvider.disconnectUser(String(reportedUserId));
    await this.refreshTokenRepository.revokeAllForUser(reportedUserId);
    return this.review(adminUserId, reportId);
  }

  // 기존 회원 탈퇴(개인정보 비우기 + 토큰 폐기)를 그대로 쓰고, 신고를 확인 완료로 바꾼다.
  // 탈퇴만 되고 확인 완료가 실패했을 수 있으니, 이미 탈퇴한 사람이면 남은 단계부터 이어서 한다.
  async withdrawReported(adminUserId: string, reportId: string): Promise<AdminReportDetail> {
    await this.requireAdmin(adminUserId);
    const report = await this.requireReport(reportId);
    const reportedUserId = await this.resolveReportedUserId(report);
    if (reportedUserId === null) {
      throw new HttpError(400, 'VALIDATION_FAILED', '처분할 사용자가 없습니다.');
    }
    if (reportedUserId === parseUserId(adminUserId)) {
      throw new HttpError(400, 'VALIDATION_FAILED', '자기 자신은 탈퇴시킬 수 없습니다.');
    }
    const reported = await this.userRepository.findById(reportedUserId);
    if (!reported?.deletedAt) {
      await this.userService.withdraw(String(reportedUserId));
    }
    this.socketProvider.disconnectUser(String(reportedUserId));
    return this.review(adminUserId, reportId);
  }

  private async requireAdmin(userId: string): Promise<void> {
    const user = await this.userRepository.findById(parseUserId(userId));
    const email = user?.email?.toLowerCase() ?? '';
    if (!email || !this.env.adminEmails.includes(email)) {
      throw new HttpError(403, 'FORBIDDEN', '관리자만 볼 수 있습니다.');
    }
  }

  private async requireReport(reportId: string): Promise<ReportRecord> {
    const id = Number(reportId);
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw reportNotFound();
    }
    const report = await this.reportRepository.findById(id);
    if (!report) {
      throw reportNotFound();
    }
    return report;
  }

  // 시드 신고는 targetId 가 실제 id 라 대상 종류로 다시 찾는다.
  // 앱에서 넣은 신고(clientTargetId 있음)의 targetId 는 해시라, 찾으면 엉뚱한 사람이 나온다.
  private async resolveReportedUserId(report: ReportRecord): Promise<number | null> {
    if (report.reportedUserId !== null || report.snapshot.clientTargetId !== undefined) {
      return report.reportedUserId;
    }
    if (report.targetType === 'user') {
      return report.targetId;
    }
    if (report.targetType === 'message') {
      return this.reportRepository.findMessageSenderId(report.targetId);
    }
    return null;
  }

  private async toListItem(report: ReportRecord): Promise<AdminReportListItem> {
    const reporter = await this.userRepository.findById(report.reporterId);
    const reportedUserId = await this.resolveReportedUserId(report);
    const reported =
      reportedUserId === null ? null : await this.userRepository.findById(reportedUserId);
    const roomTitle =
      report.snapshot.roomTitle ??
      (report.roomId === null ? null : await this.reportRepository.findRoomTitle(report.roomId));

    return {
      id: String(report.id),
      targetType: report.targetType,
      reason: report.reason,
      status: report.status,
      createdAt: report.createdAt.toISOString(),
      reviewedAt: report.reviewedAt?.toISOString() ?? null,
      reporterNickname: reporter?.nickname ?? null,
      reportedNickname: reported?.nickname ?? report.snapshot.target.author ?? null,
      roomTitle,
      preview: previewOf(report.snapshot),
    };
  }

  private async toDetail(report: ReportRecord): Promise<AdminReportDetail> {
    const item = await this.toListItem(report);
    const reportedUserId = await this.resolveReportedUserId(report);
    const reported =
      reportedUserId === null ? null : await this.userRepository.findById(reportedUserId);
    return {
      ...item,
      snapshot: report.snapshot,
      reportedUser: reported
        ? {
            id: String(reported.id),
            nickname: reported.nickname,
            isSuspended: reported.suspendedAt !== null,
            isWithdrawn: reported.deletedAt !== null,
          }
        : null,
    };
  }
}
