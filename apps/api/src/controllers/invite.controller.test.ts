import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { HttpError } from '#common/errors/http-error.util.ts';
import type { RoomService } from '#services';
import { createTestApp } from '../test/create-test-app.util.ts';

const INVITE_CODE = 'liEo_Fv8-A';

function setup() {
  const getInvitePreview = vi
    .fn<RoomService['getInvitePreview']>()
    .mockResolvedValue({ title: '일본 여행 방', memberCount: 3 });
  const { app } = createTestApp({ roomService: { getInvitePreview } });
  return { app, getInvitePreview };
}

describe('GET /invites/:inviteCode', () => {
  it('로그인하지 않아도 방 제목과 인원을 돌려준다', async () => {
    const { app, getInvitePreview } = setup();

    const res = await request(app).get(`/invites/${INVITE_CODE}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ title: '일본 여행 방', memberCount: 3 });
    expect(getInvitePreview).toHaveBeenCalledWith(INVITE_CODE);
  });

  it.each([
    ['없는 코드면 404', 404, 'INVITE_NOT_FOUND'],
    ['만료된 코드면 410', 410, 'INVITE_EXPIRED'],
  ] as const)('%s', async (_name, status, code) => {
    const { app, getInvitePreview } = setup();
    getInvitePreview.mockRejectedValue(new HttpError(status, code, '실패'));

    const res = await request(app).get(`/invites/${INVITE_CODE}`);

    expect(res.status).toBe(status);
    expect(res.body.error.code).toBe(code);
  });

  it.each(['short', 'too-long-code', 'abc%20def%20', '%00%00%00%00%00%00%00%00%00%00'])(
    '코드 모양이 올바르지 않으면 400 (%s)',
    async (inviteCode) => {
      const { app, getInvitePreview } = setup();

      const res = await request(app).get(`/invites/${inviteCode}`);

      expect(res.status).toBe(400);
      expect(getInvitePreview).not.toHaveBeenCalled();
    },
  );
});
