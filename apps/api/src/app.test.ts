import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.ts';
import { createContainer } from '#common/di/container.ts';

describe('GET /health', () => {
  it('api 상태를 돌려준다', async () => {
    const res = await request(createApp(createContainer())).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, service: 'api' });
  });
});
