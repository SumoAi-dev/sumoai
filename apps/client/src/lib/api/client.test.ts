import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '@/test/server';
import { apiGet } from './client';

const API_URL = 'http://localhost:4000';

describe('apiGet', () => {
  it('JSON 응답을 돌려준다', async () => {
    server.use(http.get(`${API_URL}/health`, () => HttpResponse.json({ ok: true })));

    await expect(apiGet('/health')).resolves.toEqual({ ok: true });
  });

  it('실패 응답이면 에러를 던진다', async () => {
    server.use(http.get(`${API_URL}/health`, () => new HttpResponse(null, { status: 500 })));

    await expect(apiGet('/health')).rejects.toThrow('/health 요청 실패 (500)');
  });
});
