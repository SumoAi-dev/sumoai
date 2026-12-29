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
export type CreateReportRequest =
  | {
      // 단체방 메시지. 원문 · 작성자 · 앞뒤 대화는 서버가 저장된 메시지에서 읽는다.
      targetType: 'message';
      reason: ReportReason;
      roomId: string;
      messageId: string;
    }
  | {
      // AI 창의 답변. 서버에 저장되지 않아서 앱이 내용을 함께 보낸다.
      targetType: 'ai_message';
      reason: ReportReason;
      roomId: string;
      // 앱 안의 말풍선 id. 같은 답변을 두 번 신고하는지 이 값으로 구분한다.
      clientTargetId: string;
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
