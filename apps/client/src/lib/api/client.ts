import type { ApiErrorResponse } from '@sumo-ai/shared';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

// 서버가 { error: { code, message } } 로 실패를 알려 주면 code 를 담아 던진다.
// 화면에서는 error.code 로 나눠 처리한다 (예: INVALID_REFRESH_TOKEN 이면 로그인 화면으로).
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  // 로그인이 필요한 요청은 액세스 토큰을 넘긴다 → Authorization: Bearer <토큰>
  accessToken?: string | null;
};

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  return typeof value === 'object' && value !== null && 'error' in value;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, accessToken } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'include',
  });

  // 204 처럼 내용이 없는 성공 응답
  if (res.status === 204) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    return undefined as T;
  }

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const error = isApiErrorResponse(json) ? json.error : null;
    throw new ApiError(
      res.status,
      error?.code ?? null,
      error?.message ?? `${path} 요청 실패 (${res.status})`,
    );
  }
  // 응답 모양은 api 와 같은 @sumo-ai/shared 타입으로 맞춘다. 실행 중에 검사하려면 zod 로 parse 한다.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return json as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path);
}
