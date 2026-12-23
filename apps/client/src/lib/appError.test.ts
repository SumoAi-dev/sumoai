import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiRequest } from '@/lib/api';
import { detailReason, toAppError } from '@/lib/appError';
import { server } from '@/test/server';

const API_URL = 'http://localhost:4000';

function respondWith(status: number, code: string) {
  server.use(
    http.get(`${API_URL}/x`, () => HttpResponse.json({ error: { code, message: '' } }, { status })),
  );
}

async function errorOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return toAppError(error);
  }
  throw new Error('실패해야 하는데 성공했다');
}

describe('toAppError', () => {
  it('서버에 닿지 못하면 network', async () => {
    server.use(http.get(`${API_URL}/auth/me`, () => HttpResponse.error()));

    await expect(errorOf(apiRequest('/auth/me'))).resolves.toEqual({ kind: 'network' });
  });

  it('400 은 validation 이고, 칸별 이유(details)를 꺼낼 수 있다', async () => {
    server.use(
      http.patch(`${API_URL}/users/me`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_FAILED',
              message: '요청 값이 올바르지 않습니다.',
              details: [{ field: 'nickname', reason: '닉네임은 2~10자로 입력해 주세요' }],
            },
          },
          { status: 400 },
        ),
      ),
    );

    const error = await errorOf(apiRequest('/users/me', { method: 'PATCH', body: {} }));

    expect(error.kind).toBe('validation');
    expect(error.code).toBe('VALIDATION_FAILED');
    expect(detailReason(error, 'nickname')).toBe('닉네임은 2~10자로 입력해 주세요');
    expect(detailReason(error, 'email')).toBeNull();
  });

  it('상태 코드별 종류: 401 auth · 409 conflict · 500 server', async () => {
    respondWith(401, 'AUTH_REQUIRED');
    await expect(errorOf(apiRequest('/x'))).resolves.toMatchObject({ kind: 'auth' });
    respondWith(409, 'OUTDATED_TERMS');
    await expect(errorOf(apiRequest('/x'))).resolves.toMatchObject({
      kind: 'conflict',
      code: 'OUTDATED_TERMS',
    });
    respondWith(500, 'INTERNAL_ERROR');
    await expect(errorOf(apiRequest('/x'))).resolves.toMatchObject({ kind: 'server' });
  });
});
