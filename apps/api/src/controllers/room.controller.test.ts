import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { HttpError } from '#common/errors/http-error.util.ts';
import type { RoomService } from '#services';
import { createTestApp } from '../test/create-test-app.util.ts';

async function setup() {
  const leaveRoom = vi.fn<RoomService['leave']>().mockResolvedValue();
  const { app, createLoggedInUser, socketProvider } = createTestApp({ leaveRoom });
  const removeUserFromRoom = vi.spyOn(socketProvider, 'removeUserFromRoom');
  const { user, accessToken } = await createLoggedInUser();
  const leave = (roomId: string) =>
    request(app)
      .delete(`/rooms/${roomId}/members/me`)
      .set('Authorization', `Bearer ${accessToken}`);
  return { app, leave, leaveRoom, removeUserFromRoom, userId: user.id.toString() };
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
