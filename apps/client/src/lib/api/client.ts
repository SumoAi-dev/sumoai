import type { ApiErrorDetail, ApiErrorResponse } from '@sumo-ai/shared';

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

// 서버가 이 시간 안에 답하지 않으면 요청을 끊고 "인터넷 연결" 오류로 본다.
// 서버가 멈춰도 로그아웃 같은 버튼이 영영 기다리지 않게 한다.
const REQUEST_TIMEOUT_MS = 15_000;

// 서버가 { error: { code, message, details } } 로 실패를 알려 주면 그대로 담아 던진다.
// 화면은 이 에러를 직접 보지 말고 toAppError() 로 바꿔서 종류(network · auth · …)로 처리한다.
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly details: ApiErrorDetail[];

  constructor(
    status: number,
    code: string | null,
    message: string,
    details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// 서버에 닿지 못했을 때 (인터넷 끊김 · 시간 초과)
export class NetworkError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'NetworkError';
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  // 로그인이 필요한 요청은 액세스 토큰을 넘긴다 → Authorization: Bearer <토큰>
  accessToken?: string | null;
};

// 만료된 액세스 토큰을 받아 새 토큰을 돌려주는 함수. lib/session.ts 가 넣는다.
type AccessTokenRefresher = (staleToken: string) => Promise<string | null>;
let refreshAccessToken: AccessTokenRefresher | null = null;

export function setAccessTokenRefresher(refresher: AccessTokenRefresher | null) {
  refreshAccessToken = refresher;
}

function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  return typeof value === 'object' && value !== null && 'error' in value;
}

// 응답을 끝까지 받지 못하면(연결 실패 · 시간 초과로 끊음) NetworkError 로 바꾼다.
// 헤더만 오고 본문이 멈출 수도 있어서, 본문을 다 읽을 때까지 시간을 잰다.
async function fetchWithTimeout(
  url: string,
  init: RequestInit,
): Promise<{ res: Response; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    return { res, text: await res.text() };
  } catch (error) {
    throw new NetworkError(`${url} 에 연결하지 못했습니다`, { cause: error });
  } finally {
    clearTimeout(timer);
  }
}

// 액세스 토큰이 만료됐으면(401) 새 토큰을 받아 한 번만 다시 보낸다.
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  try {
    return await sendRequest<T>(path, options);
  } catch (error) {
    const { accessToken } = options;
    if (!(error instanceof ApiError && error.status === 401) || !accessToken) {
      throw error;
    }
    const newAccessToken = await refreshAccessToken?.(accessToken);
    if (!newAccessToken) {
      throw error;
    }
    return await sendRequest<T>(path, { ...options, accessToken: newAccessToken });
  }
}

// JSON 이 아니거나 비어 있으면 null
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function sendRequest<T>(path: string, options: RequestOptions): Promise<T> {
  const { method = 'GET', body, accessToken } = options;
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const { res, text } = await fetchWithTimeout(`${API_URL}${path}`, {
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

  const json = parseJson(text);
  if (!res.ok) {
    const error = isApiErrorResponse(json) ? json.error : null;
    throw new ApiError(
      res.status,
      error?.code ?? null,
      error?.message ?? `${path} 요청 실패 (${res.status})`,
      error?.details ?? [],
    );
  }
  // 응답 모양은 api 와 같은 @sumo-ai/shared 타입으로 맞춘다. 실행 중에 검사하려면 zod 로 parse 한다.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return json as T;
}

export function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path);
}
