import { Router, type RequestHandler } from 'express';

type Deps = {
  requireAuth: RequestHandler;
  requireAdmin: RequestHandler;
};

// /admin 아래 경로. 관리자 기능 API 는 각 컨트롤러가 requireAuth, requireAdmin 을 붙여 /admin/* 에 만든다.
export class AdminController {
  readonly router = Router();

  constructor({ requireAuth, requireAdmin }: Deps) {
    // 관리자 확인이 되는지 보는 용도
    this.router.get('/ping', requireAuth, requireAdmin, (_req, res) => {
      res.json({ ok: true });
    });
  }
}
