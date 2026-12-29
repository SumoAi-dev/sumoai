import type {
  AdminReportDetailResponse,
  AdminReportListResponse,
  CreateReportRequest,
  CreateReportResponse,
} from '@sumo-ai/shared';
import { apiRequest } from './client';

export const postReport = (accessToken: string, body: CreateReportRequest) =>
  apiRequest<CreateReportResponse>('/reports', { method: 'POST', body, accessToken });

export const getAdminReports = (accessToken: string) =>
  apiRequest<AdminReportListResponse>('/admin/reports', { accessToken });

export const getAdminReport = (accessToken: string, id: string) =>
  apiRequest<AdminReportDetailResponse>(`/admin/reports/${id}`, { accessToken });

export const postAdminReportReview = (accessToken: string, id: string) =>
  apiRequest<AdminReportDetailResponse>(`/admin/reports/${id}/review`, {
    method: 'POST',
    accessToken,
  });

export const postAdminReportSuspend = (accessToken: string, id: string) =>
  apiRequest<AdminReportDetailResponse>(`/admin/reports/${id}/suspend`, {
    method: 'POST',
    accessToken,
  });

export const postAdminReportWithdraw = (accessToken: string, id: string) =>
  apiRequest<AdminReportDetailResponse>(`/admin/reports/${id}/withdraw`, {
    method: 'POST',
    accessToken,
  });
