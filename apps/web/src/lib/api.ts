const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { credentials: 'include' });
  if (!res.ok) throw new Error(`${path} 요청 실패 (${res.status})`);
  // 응답 모양은 api 와 같은 @sumo-ai/shared 타입으로 맞춘다. 실행 중에 검사하려면 zod 로 parse 한다.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return (await res.json()) as T;
}
