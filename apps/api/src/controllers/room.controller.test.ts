import type { RoomDetailResponse, RoomSummary } from '@sumo-ai/shared';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { HttpError } from '#common/errors/http-error.util.ts';
import type { RoomService } from '#services';
import { createTestApp } from '../test/create-test-app.util.ts';

const ROOM_SUMMARY: RoomSummary = {
  id: '1',
  title: '일본 여행 방',
  lastMessage: null,
  unreadCount: 3,
  createdAt: '2026-12-24T03:00:00.000Z',
};
const ROOM_DETAIL: RoomDetailResponse = {
  id: '1',
  title: '일본 여행 방',
  createdAt: '2026-12-24T03:00:00.000Z',
  members: [{ id: '7', nickname: '재영', photoUrl: null }],
};

async function setup() {
  const listRooms = vi.fn<RoomService['list']>().mockResolvedValue({ rooms: [ROOM_SUMMARY] });
  const getRoom = vi.fn<RoomService['get']>().mockResolvedValue(ROOM_DETAIL);
  const markRead = vi.fn<RoomService['markRead']>().mockResolvedValue();
  const leaveRoom = vi.fn<RoomService['leave']>().mockResolvedValue();
  const { app, createLoggedInUser, socketProvider } = createTestApp({
    roomService: { list: listRooms, get: getRoom, markRead, leave: leaveRoom },
  });
  const removeUserFromRoom = vi.spyOn(socketProvider, 'removeUserFromRoom');
  const { user, accessToken } = await createLoggedInUser();
  const leave = (roomId: string) =>
    request(app)
      .delete(`/rooms/${roomId}/members/me`)
      .set('Authorization', `Bearer ${accessToken}`);
  const get = (path: string) =>
    request(app).get(path).set('Authorization', `Bearer ${accessToken}`);
  const read = (roomId: string, body: object) =>
    request(app)
      .put(`/rooms/${roomId}/read`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body);
  return {
    app,
    get,
    read,
    markRead,
    listRooms,
    getRoom,
    leave,
    leaveRoom,
    removeUserFromRoom,
    userId: user.id.toString(),
  };
}

describe('DELETE /rooms/:roomId/members/me', () => {
  it('나가면 204 이고, 그 사용자의 소켓을 방에서 뺀다', async () => {
    const { leave, leaveRoom, removeUserFromRoom, userId } = await setup();

    const res = await leave('1');

    expect(res.status).toBe(204);
    expect(leaveRoom).toHaveBeenCalledWith(userId, 1);
    expect(removeUserFromRoom).toHaveBeenCalledWith(userId, 1);
  });

  it('나가기에 실패하면 소켓을 빼지 않는다', async () => {
    const { leave, leaveRoom, removeUserFromRoom } = await setup();
    leaveRoom.mockRejectedValue(new HttpError(404, 'ROOM_NOT_FOUND', '없음'));

    const res = await leave('1');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROOM_NOT_FOUND');
    expect(removeUserFromRoom).not.toHaveBeenCalled();
  });

  it('로그인하지 않으면 401, 방 id 가 올바르지 않으면 400', async () => {
    const { app, leave, leaveRoom } = await setup();

    const unauthorized = await request(app).delete('/rooms/1/members/me');
    const invalid = await leave('abc');

    expect([unauthorized.status, invalid.status]).toEqual([401, 400]);
    expect(leaveRoom).not.toHaveBeenCalled();
  });
});

describe('GET /rooms', () => {
  it('내 방 목록을 돌려준다', async () => {
    const { get, listRooms, userId } = await setup();

    const res = await get('/rooms');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ rooms: [ROOM_SUMMARY] });
    expect(listRooms).toHaveBeenCalledWith(userId);
  });

  it('방 하나의 정보를 돌려준다', async () => {
    const { get, getRoom, userId } = await setup();

    const res = await get('/rooms/1');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(ROOM_DETAIL);
    expect(getRoom).toHaveBeenCalledWith(userId, 1);
  });

  it('로그인하지 않으면 401, 방 id 가 올바르지 않으면 400', async () => {
    const { app, get } = await setup();

    const responses = await Promise.all([
      request(app).get('/rooms'),
      request(app).get('/rooms/1'),
      get('/rooms/abc'),
    ]);

    expect(responses.map((res) => res.status)).toEqual([401, 401, 400]);
  });
});

describe('PUT /rooms/:roomId/read', () => {
  it('읽은 메시지를 저장하고 204', async () => {
    const { read, markRead, userId } = await setup();

    const res = await read('1', { messageId: '120' });

    expect(res.status).toBe(204);
    expect(markRead).toHaveBeenCalledWith(userId, 1, 120);
  });

  it('로그인하지 않으면 401, 메시지 id 가 올바르지 않으면 400', async () => {
    const { app, read, markRead } = await setup();

    const responses = await Promise.all([
      request(app).put('/rooms/1/read').send({ messageId: '120' }),
      read('1', { messageId: 'abc' }),
      read('1', {}),
    ]);

    expect(responses.map((res) => res.status)).toEqual([401, 400, 400]);
    expect(markRead).not.toHaveBeenCalled();
  });
});
