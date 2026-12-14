import type { HealthResponse } from '@sumo-ai/shared';
import { Router } from 'express';

export class HealthController {
  readonly router = Router();

  constructor() {
    this.router.get('/', (_req, res) => {
      const body: HealthResponse = { ok: true, service: 'api', time: new Date().toISOString() };
      res.json(body);
    });
  }
}
