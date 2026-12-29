import type {
  AdminReportDetail,
  AdminReportListItem,
  CreateReportResponse,
  ReportReason,
  ReportSnapshot,
  ReportSnapshotLine,
} from '@sumo-ai/shared';
import { HttpError } from '#common/errors/http-error.util.ts';
import { aiReportTargetId } from '#common/utils/report-target-id.util.ts';
import { parseUserId } from '#common/utils/user-id.util.ts';
import type { Env } from '#common/config/env.ts';
import type { SocketProvider } from '#providers';
import type {
  MessageRecord,
  MessageRepository,
  NewReport,
  RefreshTokenRepository,
  ReportRecord,
  ReportRepository,
  User,
  UserRepository,
} from '#repositories';
import { EMAIL_PROVIDER } from './auth.service.ts';
import type { RoomService } from './room.service.ts';
import type { UserService } from './user.service.ts';

// 신고한 말 앞뒤로 함께 남기는 대화 수
const NEARBY_COUNT = 3;

export type CreateReportInput =
  | { targetType: 'message'; reason: ReportReason; roomId: number; messageId: number }
  | {
      targetType: 'ai_message';
      reason: ReportReason;
      roomId: number;
      clientTargetId: string;
      content: string;
      before: ReportSnapshotLine[];
      after: ReportSnapshotLine[];
    };

type Deps = {
  env: Pick<Env, 'adminEmails'>;
  reportRepository: Pick<
    ReportRepository,
    | 'findById'
    | 'findSameTarget'
    | 'listNewest'
    | 'create'
    | 'markReviewed'
    | 'findRoomTitles'
    | 'findMessageSenderId'
  >;
  messageRepository: Pick<MessageRepository, 'findByIds' | 'findByRoomId' | 'findAfter'>;
  roomService: Pick<RoomService, 'assertMember'>;
  userRepository: Pick<UserRepository, 'findById' | 'findByIds' | 'suspend'>;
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

const SENDER_LABEL = { user: '알 수 없음', ai: 'AI', system: '시스템' };

function toLine({ sender, senderType, content }: MessageRecord): ReportSnapshotLine {
  return { author: sender?.nickname ?? SENDER_LABEL[senderType], content: content ?? '' };
}

function uniqueIds(ids: (number | null)[]): number[] {
  return [...new Set(ids.filter((id) => id !== null))];
}

function previewOf(snapshot: ReportSnapshot): string {
  return snapshot.target.content?.trim() || '(내용 없음)';
}

export class ReportService {
  private readonly env: Deps['env'];
  private readonly reportRepository: Deps['reportRepository'];
  private readonly messageRepository: Deps['messageRepository'];
  private readonly roomService: Deps['roomService'];
  private readonly userRepository: Deps['userRepository'];
  private readonly refreshTokenRepository: Deps['refreshTokenRepository'];
  private readonly userService: Deps['userService'];
  private readonly socketProvider: Deps['socketProvider'];

  constructor({
    env,
    reportRepository,
    messageRepository,
    roomService,
    userRepository,
    refreshTokenRepository,
    userService,
    socketProvider,
  }: Deps) {
    this.env = env;
    this.reportRepository = reportRepository;
    this.messageRepository = messageRepository;
    this.roomService = roomService;
    this.userRepository = userRepository;
    this.refreshTokenRepository = refreshTokenRepository;
    this.userService = userService;
    this.socketProvider = socketProvider;
  }

  // 방 멤버가 메시지 또는 AI 답변을 신고한다. 같은 대상은 한 번만 받는다.
  async create(userId: string, input: CreateReportInput): Promise<CreateReportResponse> {
    const reporterId = parseUserId(userId);
    await this.roomService.assertMember(userId, input.roomId);
    const report =
      input.targetType === 'message'
        ? await this.toMessageReport(reporterId, input)
        : this.toAiReport(reporterId, input);

    const findExisting = () =>
      this.reportRepository.findSameTarget(reporterId, report.targetType, report.targetId);
    if (await findExisting()) {
      throw reportAlreadyExists();
    }
    try {
      const created = await this.reportRepository.create(report);
      return { id: String(created.id) };
    } catch (error) {
      // 같은 신고가 동시에 오면 둘 다 위 확인을 통과하고 한쪽이 중복 불가에 걸린다.
      if (await findExisting()) {
        throw reportAlreadyExists();
      }
      throw error;
    }
  }

  // 앱이 보낸 글을 믿지 않고 저장된 메시지에서 읽는다. 내용을 꾸며 남을 처분받게 할 수 없다.
  private async toMessageReport(
    reporterId: number,
    { roomId, messageId, reason }: Extract<CreateReportInput, { targetType: 'message' }>,
  ): Promise<NewReport> {
    const [message] = await this.messageRepository.findByIds([messageId]);
    if (!message || message.roomId !== roomId) {
      throw new HttpError(404, 'MESSAGE_NOT_FOUND', '메시지를 찾을 수 없습니다.');
    }
    const senderId = message.sender?.id ?? null;
    if (senderId === reporterId) {
      throw new HttpError(400, 'VALIDATION_FAILED', '내 메시지는 신고할 수 없습니다.');
    }
    const [before, after] = await Promise.all([
      this.messageRepository.findByRoomId({ roomId, beforeId: messageId, limit: NEARBY_COUNT }),
      this.messageRepository.findAfter(roomId, messageId, NEARBY_COUNT),
    ]);
    return {
      reporterId,
      roomId,
      targetType: message.senderType === 'ai' ? 'ai_message' : 'message',
      targetId: messageId,
      snapshot: {
        target: { id: messageId, ...toLine(message) },
        before: before.toReversed().map(toLine),
        after: after.map(toLine),
      },
      reason,
      reportedUserId: senderId,
    };
  }

  private toAiReport(
    reporterId: number,
    input: Extract<CreateReportInput, { targetType: 'ai_message' }>,
  ): NewReport {
    const { roomId, clientTargetId, content, before, after, reason } = input;
    return {
      reporterId,
      roomId,
      targetType: 'ai_message',
      targetId: aiReportTargetId(roomId, clientTargetId),
      snapshot: {
        target: { id: clientTargetId, content, author: SENDER_LABEL.ai },
        before,
        after,
        clientTargetId,
      },
      reason,
      reportedUserId: null,
    };
  }

  async list(adminUserId: string): Promise<AdminReportListItem[]> {
    await this.requireAdmin(adminUserId);
    const reports = await this.reportRepository.listNewest();
    const items = await this.withReportedUser(reports);
    return items.map(({ item }) => item);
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
    // 이메일 가입은 주인인지 확인하지 않으므로, 관리자 이메일을 적어 가입해도 관리자로 보지 않는다.
    if (!email || user?.provider === EMAIL_PROVIDER || !this.env.adminEmails.includes(email)) {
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

  // 시드 신고처럼 reportedUserId 가 비어 있으면 대상 종류로 다시 찾는다.
  private async resolveReportedUserId(report: ReportRecord): Promise<number | null> {
    if (report.reportedUserId !== null) {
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

  // 목록 한 줄과 피신고자. 신고가 많아도 사용자 · 방은 한 번씩만 조회한다.
  private async withReportedUser(
    reports: ReportRecord[],
  ): Promise<{ item: AdminReportListItem; reported: User | null }[]> {
    const reportedUserIds = await Promise.all(
      reports.map((report) => this.resolveReportedUserId(report)),
    );
    const userIds = [...reports.map(({ reporterId }) => reporterId), ...reportedUserIds];
    const roomIds = reports.map(({ roomId }) => roomId);
    const [users, roomTitles] = await Promise.all([
      this.userRepository.findByIds(uniqueIds(userIds)),
      this.reportRepository.findRoomTitles(uniqueIds(roomIds)),
    ]);
    const userById = new Map(users.map((user) => [user.id, user]));

    return reports.map((report, index) => {
      const reported = userById.get(reportedUserIds[index] ?? 0) ?? null;
      const item: AdminReportListItem = {
        id: String(report.id),
        targetType: report.targetType,
        reason: report.reason,
        status: report.status,
        createdAt: report.createdAt.toISOString(),
        reviewedAt: report.reviewedAt?.toISOString() ?? null,
        reporterNickname: userById.get(report.reporterId)?.nickname ?? null,
        reportedNickname: reported?.nickname ?? report.snapshot.target.author ?? null,
        roomTitle: report.snapshot.roomTitle ?? roomTitles.get(report.roomId ?? 0) ?? null,
        preview: previewOf(report.snapshot),
      };
      return { item, reported };
    });
  }

  private async toDetail(report: ReportRecord): Promise<AdminReportDetail> {
    const [found] = await this.withReportedUser([report]);
    if (!found) {
      throw reportNotFound();
    }
    const { item, reported } = found;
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
