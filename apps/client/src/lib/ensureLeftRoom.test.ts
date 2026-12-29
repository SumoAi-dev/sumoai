import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, NetworkError } from '@/lib/api';
import { server } from '@/test/server';
import { ensureLeftRoom } from './ensureLeftRoom';

const ROOM_URL = 'http://localhost:4000/rooms/1';
const notFound = () =>
  HttpResponse.json({ error: { code: 'ROOM_NOT_FOUND', message: '' } }, { status: 404 });
const ok = () => HttpResponse.json({});

function setup(leaveResponse: () => Response, roomResponse: () => Response = ok) {
  const getRoom = vi.fn<() => Response>(roomResponse);
  server.use(
    http.delete(`${ROOM_URL}/members/me`, () => leaveResponse()),
    http.get(ROOM_URL, () => getRoom()),
  );
  return { getRoom };
}

describe('ensureLeftRoom', () => {
  it.each([
    ['나갔으면', () => new HttpResponse(null, { status: 204 })],
    ['이미 나간 방이면', notFound],
  ])('%s 방을 확인하지 않고 끝낸다', async (_name, leaveResponse) => {
    const { getRoom } = setup(leaveResponse);

    await expect(ensureLeftRoom('1', 'token')).resolves.toBeUndefined();
    expect(getRoom).not.toHaveBeenCalled();
  });

  it('응답만 끊겼고 실제로는 나갔으면 성공으로 본다', async () => {
    setup(() => HttpResponse.error(), notFound);

    await expect(ensureLeftRoom('1', 'token')).resolves.toBeUndefined();
  });

  it.each([
    ['아직 멤버면', ok],
    ['확인도 못 하면', () => HttpResponse.error()],
  ])('응답이 끊겼고 %s 에러를 던진다', async (_name, roomResponse) => {
    setup(() => HttpResponse.error(), roomResponse);

    await expect(ensureLeftRoom('1', 'token')).rejects.toBeInstanceOf(NetworkError);
  });

  it('서버가 거절했으면 방을 확인하지 않고 에러를 던진다', async () => {
    const { getRoom } = setup(() => new HttpResponse(null, { status: 500 }));

    await expect(ensureLeftRoom('1', 'token')).rejects.toBeInstanceOf(ApiError);
    expect(getRoom).not.toHaveBeenCalled();
  });
});
