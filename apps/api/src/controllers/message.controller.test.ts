import {
  MESSAGE_PAGE_DEFAULT_LIMIT,
  MESSAGE_PAGE_MAX_LIMIT,
  type MessageListResponse,
} from '@sumo-ai/shared';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { HttpError } from '#common/errors/http-error.util.ts';
import type { MessageService } from '#services';
import { createTestApp } from '../test/create-test-app.util.ts';

const PAGE: MessageListResponse = {
  messages: [
    {
      id: '120',
      clientMessageId: null,
      roomId: '1',
      senderType: 'user',
      sender: { id: '7', nickname: '재영', photoUrl: null },
      type: 'text',
      content: '안녕',
      createdAt: '2026-12-24T03:00:00.000Z',
    },
  ],
  nextCursor: '120',
};

async function setup() {
  const listMessages = vi.fn<MessageService['list']>().mockResolvedValue(PAGE);
  const { app, createLoggedInUser } = createTestApp({ listMessages });
  const { user, accessToken } = await createLoggedInUser();
  const get = (path: string) =>
    request(app).get(path).set('Authorization', `Bearer ${accessToken}`);
  return { app, get, listMessages, userId: user.id.toString() };
}

describe('GET /rooms/:roomId/messages', () => {
  it('로그인하지 않으면 401', async () => {
    const { app, listMessages } = await setup();

    const res = await request(app).get('/rooms/1/messages');

    expect(res.status).toBe(401);
    expect(listMessages).not.toHaveBeenCalled();
  });

  it('before · limit 이 없으면 최근 메시지를 기본 개수만큼 부른다', async () => {
    const { get, listMessages, userId } = await setup();

    const res = await get('/rooms/1/messages');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(PAGE);
    expect(listMessages).toHaveBeenCalledWith(userId, {
      roomId: 1,
      beforeId: undefined,
      limit: MESSAGE_PAGE_DEFAULT_LIMIT,
    });
  });

  it('before · limit 을 숫자로 바꿔 넘긴다', async () => {
    const { get, listMessages, userId } = await setup();

    await get('/rooms/1/messages?before=120&limit=10');

    expect(listMessages).toHaveBeenCalledWith(userId, { roomId: 1, beforeId: 120, limit: 10 });
  });

  it.each([
    '/rooms/abc/messages',
    '/rooms/1/messages?before=abc',
    '/rooms/1/messages?before=0',
    '/rooms/1/messages?limit=0',
    '/rooms/1/messages?limit=1.5',
    `/rooms/1/messages?limit=${MESSAGE_PAGE_MAX_LIMIT + 1}`,
  ])('값이 올바르지 않으면 400: %s', async (path) => {
    const { get, listMessages } = await setup();

    const res = await get(path);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(listMessages).not.toHaveBeenCalled();
  });

  it('멤버가 아니면 404 ROOM_NOT_FOUND', async () => {
    const { get, listMessages } = await setup();
    listMessages.mockRejectedValue(new HttpError(404, 'ROOM_NOT_FOUND', '없음'));

    const res = await get('/rooms/2/messages');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROOM_NOT_FOUND');
  });
});
