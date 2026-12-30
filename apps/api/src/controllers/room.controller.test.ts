import type { RoomDetailResponse, RoomInviteResponse, RoomSummary } from '@sumo-ai/shared';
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
const ROOM_INVITE: RoomInviteResponse = {
  inviteCode: 'liEo_Fv8bA',
  inviteExpiresAt: '2026-12-31T03:00:00.000Z',
};

async function setup() {
  const listRooms = vi.fn<RoomService['list']>().mockResolvedValue({ rooms: [ROOM_SUMMARY] });
  const getRoom = vi.fn<RoomService['get']>().mockResolvedValue(ROOM_DETAIL);
  const createRoom = vi
    .fn<RoomService['create']>()
    .mockImplementation(async (_userId, title) => ({ id: '1', title }));
  const getInvite = vi.fn<RoomService['getInvite']>().mockResolvedValue(ROOM_INVITE);
  const markRead = vi.fn<RoomService['markRead']>().mockResolvedValue();
  const leaveRoom = vi.fn<RoomService['leave']>().mockResolvedValue();
  const { app, createLoggedInUser, socketProvider } = createTestApp({
    roomService: {
      list: listRooms,
      get: getRoom,
      create: createRoom,
      getInvite,
      markRead,
      leave: leaveRoom,
    },
  });
  const removeUserFromRoom = vi.spyOn(socketProvider, 'removeUserFromRoom');
  const { user, accessToken } = await createLoggedInUser();
  const leave = (roomId: string) =>
    request(app)
      .delete(`/rooms/${roomId}/members/me`)
      .set('Authorization', `Bearer ${accessToken}`);
  const get = (path: string) =>
    request(app).get(path).set('Authorization', `Bearer ${accessToken}`);
  const create = (body: object) =>
    request(app).post('/rooms').set('Authorization', `Bearer ${accessToken}`).send(body);
  const invite = (roomId: string) =>
    request(app).post(`/rooms/${roomId}/invite`).set('Authorization', `Bearer ${accessToken}`);
  const read = (roomId: string, body: object) =>
    request(app)
      .put(`/rooms/${roomId}/read`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body);
  return {
    app,
    get,
    create,
    createRoom,
    invite,
    getInvite,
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

describe('POST /rooms', () => {
  it('방을 만들고 201 과 방 정보를 돌려준다', async () => {
    const { create, createRoom, userId } = await setup();

    const res = await create({ title: '일본 여행 방' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ id: '1', title: '일본 여행 방' });
    expect(createRoom).toHaveBeenCalledWith(userId, '일본 여행 방');
  });

  it('제목의 앞뒤 공백을 빼고 30자까지 받는다', async () => {
    const { create, createRoom, userId } = await setup();
    const longestTitle = '가'.repeat(30);

    const res = await create({ title: `  ${longestTitle}  ` });

    expect(res.status).toBe(201);
    expect(createRoom).toHaveBeenCalledWith(userId, longestTitle);
  });

  it.each([
    ['제목이 없으면', {}],
    ['제목이 비어 있으면', { title: '' }],
    ['제목이 공백뿐이면', { title: '   ' }],
    ['제목이 30자를 넘으면', { title: '가'.repeat(31) }],
    ['제목이 문자열이 아니면', { title: 123 }],
  ])('%s 400', async (_name, body) => {
    const { create, createRoom } = await setup();

    const res = await create(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(createRoom).not.toHaveBeenCalled();
  });

  it('로그인하지 않으면 401', async () => {
    const { app, createRoom } = await setup();

    const res = await request(app).post('/rooms').send({ title: '일본 여행 방' });

    expect(res.status).toBe(401);
    expect(createRoom).not.toHaveBeenCalled();
  });
});

describe('POST /rooms/:roomId/invite', () => {
  it('초대 코드와 만료 시각을 돌려준다', async () => {
    const { invite, getInvite, userId } = await setup();

    const res = await invite('1');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(ROOM_INVITE);
    expect(getInvite).toHaveBeenCalledWith(userId, 1);
  });

  it('방이 없거나 멤버가 아니면 404', async () => {
    const { invite, getInvite } = await setup();
    getInvite.mockRejectedValue(new HttpError(404, 'ROOM_NOT_FOUND', '없음'));

    const res = await invite('1');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROOM_NOT_FOUND');
  });

  it('로그인하지 않으면 401, 방 id 가 올바르지 않으면 400', async () => {
    const { app, invite, getInvite } = await setup();

    const unauthorized = await request(app).post('/rooms/1/invite');
    const invalid = await invite('abc');

    expect([unauthorized.status, invalid.status]).toEqual([401, 400]);
    expect(getInvite).not.toHaveBeenCalled();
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
