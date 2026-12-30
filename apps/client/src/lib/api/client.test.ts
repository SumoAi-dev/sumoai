import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { server } from '@/test/server';
import { apiGet, NetworkError } from './client';

const API_URL = 'http://localhost:4000';

// 헤더와 본문 일부만 온 응답. 그 뒤는 onStart 가 정하고, 요청을 끊으면 본문 읽기도 실패한다.
function stubPartialResponse(onStart?: (controller: ReadableStreamDefaultController) => void) {
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"ok":'));
        init.signal?.addEventListener('abort', () => controller.error(new Error('요청을 끊음')));
        onStart?.(controller);
      },
    });
    return new Response(body);
  });
}

describe('apiGet', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('JSON 응답을 돌려준다', async () => {
    server.use(http.get(`${API_URL}/health`, () => HttpResponse.json({ ok: true })));

    await expect(apiGet('/health')).resolves.toEqual({ ok: true });
  });

  it('실패 응답이면 에러를 던진다', async () => {
    server.use(http.get(`${API_URL}/health`, () => new HttpResponse(null, { status: 500 })));

    await expect(apiGet('/health')).rejects.toThrow('/health 요청 실패 (500)');
  });

  it('헤더만 오고 본문이 멈추면 15초 뒤 NetworkError 를 던진다', async () => {
    vi.useFakeTimers();
    stubPartialResponse();

    const request = apiGet('/health').catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(15_000);

    await expect(request).resolves.toBeInstanceOf(NetworkError);
  });

  it('본문을 받다가 끊기면 NetworkError 를 던진다', async () => {
    stubPartialResponse((controller) => controller.error(new Error('끊김')));

    await expect(apiGet('/health')).rejects.toBeInstanceOf(NetworkError);
  });
});
