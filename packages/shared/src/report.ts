// 신고 · 관리자 확인 API 의 요청 · 응답 타입. client 와 api 가 같이 쓴다.

export const REPORT_REASONS = ['abuse', 'spam', 'harassment', 'sexual', 'other'] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  abuse: '욕설 · 혐오 표현',
  spam: '스팸 · 광고',
  harassment: '괴롭힘',
  sexual: '음란 · 선정적인 내용',
  other: '기타',
};

export type ReportTargetType = 'ai_message' | 'message' | 'user';

export type ReportStatus = 'open' | 'reviewed';

export type ReportSnapshotLine = {
  author: string;
  content: string;
};

// 신고 당시 남긴 대화. 시드 데이터는 before · after 가 비어 있을 수 있다.
export type ReportSnapshot = {
  target: { id?: number | string; content: string | null; author?: string };
  before: ReportSnapshotLine[];
  after: ReportSnapshotLine[];
  roomTitle?: string;
  clientTargetId?: string;
};

// POST /reports
export type CreateReportRequest = {
  targetType: 'message' | 'ai_message';
  reason: ReportReason;
  roomTitle: string;
  // 앱 안의 메시지 id. 채팅이 아직 서버에 없어서 이 값으로 같은 메시지를 구분한다.
  clientTargetId: string;
  author: string;
  content: string;
  before: ReportSnapshotLine[];
  after: ReportSnapshotLine[];
};

export type CreateReportResponse = {
  id: string;
};

export type AdminReportListItem = {
  id: string;
  targetType: ReportTargetType;
  reason: ReportReason | null;
  status: ReportStatus;
  createdAt: string;
  reviewedAt: string | null;
  reporterNickname: string | null;
  reportedNickname: string | null;
  roomTitle: string | null;
  preview: string;
};

// GET /admin/reports
export type AdminReportListResponse = {
  reports: AdminReportListItem[];
};

export type AdminReportedUser = {
  id: string;
  nickname: string | null;
  isSuspended: boolean;
  isWithdrawn: boolean;
};

// GET /admin/reports/:id
export type AdminReportDetail = AdminReportListItem & {
  snapshot: ReportSnapshot;
  reportedUser: AdminReportedUser | null;
};

// POST /admin/reports/:id/review · suspend · withdraw 도 같은 상세를 돌려준다.
export type AdminReportDetailResponse = {
  report: AdminReportDetail;
};
