import type {
  AdminReportDetailResponse,
  AdminReportListResponse,
  CreateReportResponse,
} from '@sumo-ai/shared';
import { Router, type RequestHandler } from 'express';
import { asyncHandler } from '#common/utils/async-handler.util.ts';
import { getAuthUserId } from '#middlewares';
import type { ReportService } from '#services';
import { createReportSchema, reportIdSchema } from './report.dto.ts';

type Deps = {
  reportService: ReportService;
  requireAuth: RequestHandler;
  requireAdmin: RequestHandler;
};

// /reports 와 /admin/reports. 둘 다 로그인이 필요하고, 관리자 경로는 관리자(role)만 쓸 수 있다.
export class ReportController {
  readonly router = Router();
  readonly adminRouter = Router();

  constructor({ reportService, requireAuth, requireAdmin }: Deps) {
    this.router.use(requireAuth);
    this.adminRouter.use(requireAuth, requireAdmin);

    this.router.post(
      '/',
      asyncHandler(async (req, res) => {
        const body: CreateReportResponse = await reportService.create(
          getAuthUserId(res),
          createReportSchema.parse(req.body),
        );
        res.status(201).json(body);
      }),
    );

    this.adminRouter.get(
      '/',
      asyncHandler(async (_req, res) => {
        const body: AdminReportListResponse = {
          reports: await reportService.list(),
        };
        res.json(body);
      }),
    );

    this.adminRouter.get(
      '/:id',
      asyncHandler(async (req, res) => {
        const { id } = reportIdSchema.parse(req.params);
        const body: AdminReportDetailResponse = {
          report: await reportService.get(id),
        };
        res.json(body);
      }),
    );

    this.adminRouter.post(
      '/:id/review',
      asyncHandler(async (req, res) => {
        const { id } = reportIdSchema.parse(req.params);
        const body: AdminReportDetailResponse = {
          report: await reportService.review(id),
        };
        res.json(body);
      }),
    );

    this.adminRouter.post(
      '/:id/suspend',
      asyncHandler(async (req, res) => {
        const { id } = reportIdSchema.parse(req.params);
        const body: AdminReportDetailResponse = {
          report: await reportService.suspend(getAuthUserId(res), id),
        };
        res.json(body);
      }),
    );

    this.adminRouter.post(
      '/:id/withdraw',
      asyncHandler(async (req, res) => {
        const { id } = reportIdSchema.parse(req.params);
        const body: AdminReportDetailResponse = {
          report: await reportService.withdrawReported(getAuthUserId(res), id),
        };
        res.json(body);
      }),
    );
  }
}
