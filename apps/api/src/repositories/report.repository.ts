import type { ReportReason, ReportSnapshot, ReportStatus, ReportTargetType } from '@sumo-ai/shared';
import type { DbQuery } from '#providers';

export type ReportRecord = {
  id: number;
  reporterId: number;
  roomId: number | null;
  targetType: ReportTargetType;
  targetId: number;
  snapshot: ReportSnapshot;
  reason: ReportReason | null;
  reportedUserId: number | null;
  status: ReportStatus;
  createdAt: Date;
  reviewedAt: Date | null;
};

export type CreateReportInput = {
  reporterId: number;
  roomId: number | null;
  targetType: ReportTargetType;
  targetId: number;
  snapshot: ReportSnapshot;
  reason: ReportReason;
  reportedUserId: number | null;
};

type Deps = { db: DbQuery };

function toSnapshot(value: unknown): ReportSnapshot {
  if (typeof value !== 'object' || value === null) {
    return { target: { content: null }, before: [], after: [] };
  }
  const snapshot = value as {
    target?: ReportSnapshot['target'];
    before?: ReportSnapshot['before'];
    after?: ReportSnapshot['after'];
    roomTitle?: string;
    clientTargetId?: string;
  };
  return {
    target: snapshot.target ?? { content: null },
    before: Array.isArray(snapshot.before) ? snapshot.before : [],
    after: Array.isArray(snapshot.after) ? snapshot.after : [],
    roomTitle: snapshot.roomTitle,
    clientTargetId: snapshot.clientTargetId,
  };
}

function toReport(row: {
  id: number;
  reporterId: number;
  roomId: number | null;
  targetType: ReportTargetType;
  targetId: number;
  snapshot: unknown;
  reason: ReportReason | null;
  reportedUserId: number | null;
  status: ReportStatus;
  createdAt: Date;
  reviewedAt: Date | null;
}): ReportRecord {
  return {
    id: row.id,
    reporterId: row.reporterId,
    roomId: row.roomId,
    targetType: row.targetType,
    targetId: row.targetId,
    snapshot: toSnapshot(row.snapshot),
    reason: row.reason,
    reportedUserId: row.reportedUserId,
    status: row.status,
    createdAt: row.createdAt,
    reviewedAt: row.reviewedAt,
  };
}

export class ReportRepository {
  private readonly db: DbQuery;

  constructor({ db }: Deps) {
    this.db = db;
  }

  async findById(id: number): Promise<ReportRecord | null> {
    const row = await this.db.orm.public.Report.where({ id }).first();
    return row ? toReport(row) : null;
  }

  async findSameTarget(
    reporterId: number,
    targetType: ReportTargetType,
    targetId: number,
  ): Promise<ReportRecord | null> {
    const row = await this.db.orm.public.Report.where({ reporterId, targetType, targetId }).first();
    return row ? toReport(row) : null;
  }

  async listNewest(): Promise<ReportRecord[]> {
    const rows = await this.db.orm.public.Report.orderBy((report) => report.createdAt.desc()).all();
    return rows.map(toReport);
  }

  async create(input: CreateReportInput): Promise<ReportRecord> {
    const row = await this.db.orm.public.Report.create(input);
    return toReport(row);
  }

  async markReviewed(id: number, now = new Date()): Promise<ReportRecord | null> {
    const row = await this.db.orm.public.Report.where({ id }).update({
      status: 'reviewed',
      reviewedAt: now,
    });
    return row ? toReport(row) : null;
  }

  // 방 제목이 같은 방이 여럿이면 먼저 만들어진 방을 고른다.
  // ponytail: 채팅방 목록이 아직 예시 데이터라 제목으로만 잇는다. 방 id 를 서버가 주면 그걸로 바꾼다.
  async findRoomIdByTitle(title: string): Promise<number | null> {
    const row = await this.db.orm.public.Room.where({ title })
      .where((room) => room.deletedAt.isNull())
      .orderBy((room) => room.id.asc())
      .first();
    return row?.id ?? null;
  }

  async findRoomTitle(roomId: number): Promise<string | null> {
    const row = await this.db.orm.public.Room.where({ id: roomId }).first();
    return row?.title ?? null;
  }

  async findMessageSenderId(messageId: number): Promise<number | null> {
    const row = await this.db.orm.public.Message.where({ id: messageId }).first();
    return row?.senderId ?? null;
  }
}
