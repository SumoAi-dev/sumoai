import type { VoteDetailResponse } from '@sumo-ai/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../test/create-test-app.util.ts';

const HOUR_MS = 60 * 60 * 1000;

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * HOUR_MS).toISOString();
}

const VOTE_BODY = {
  topic: '교토는 며칠째에 갈까요?',
  options: [
    { title: '2일차', description: '유니버설 다음 날' },
    { title: '3일차', description: '' },
  ],
  isMultipleChoice: false,
};

// 재영(만든 사람) · 민지(멤버) · 수환(다른 방 사람)과 재영 · 민지가 있는 방 하나
async function setup() {
  const testApp = createTestApp();
  const jaeyoung = await testApp.createLoggedInUser();
  const minji = await testApp.createLoggedInUser({
    providerUserId: 'google-sub-2',
    nickname: '민지',
  });
  const suhwan = await testApp.createLoggedInUser({
    providerUserId: 'google-sub-3',
    nickname: '수환',
  });
  const room = testApp.voteRepository.addRoom('일본 여행 방', [jaeyoung.user.id, minji.user.id]);
  return { ...testApp, jaeyoung, minji, suhwan, room };
}

type Setup = Awaited<ReturnType<typeof setup>>;

function bearer(token: string) {
  return `Bearer ${token}`;
}

// 선택지 id 목록. 투표는 선택지가 2개 이상이라 앞의 두 개는 항상 있다.
function toOptionIds(options: { id: string }[]): [string, string, ...string[]] {
  const [first, second, ...rest] = options.map((option) => option.id);
  if (first === undefined || second === undefined) {
    throw new Error('선택지가 2개 이상이어야 합니다.');
  }
  return [first, second, ...rest];
}

// 재영이 방에 투표를 만들고 투표 id 와 선택지 id 를 돌려준다
async function createVote(context: Setup, body: object = {}) {
  const res = await request(context.app)
    .post(`/rooms/${context.room.id}/votes`)
    .set('Authorization', bearer(context.jaeyoung.accessToken))
    .send({ ...VOTE_BODY, deadline: hoursFromNow(24), ...body });
  expect(res.status).toBe(201);
  const vote: VoteDetailResponse = res.body;
  return { voteId: vote.id, optionIds: toOptionIds(vote.options) };
}

function castBallot(context: Setup, accessToken: string, voteId: string, optionIds: string[]) {
  return request(context.app)
    .put(`/votes/${voteId}/ballot`)
    .set('Authorization', bearer(accessToken))
    .send({ optionIds });
}

function updateVote(context: Setup, accessToken: string, voteId: string, body: object) {
  return request(context.app)
    .patch(`/votes/${voteId}`)
    .set('Authorization', bearer(accessToken))
    .send(body);
}

describe('POST /rooms/:roomId/votes 투표 만들기', () => {
  it('방 멤버가 만들면 201 과 상세 모양을 돌려주고, 방에 투표 카드 메시지를 만든다', async () => {
    const context = await setup();
    const deadline = hoursFromNow(24);

    const res = await request(context.app)
      .post(`/rooms/${context.room.id}/votes`)
      .set('Authorization', bearer(context.jaeyoung.accessToken))
      .send({ ...VOTE_BODY, deadline });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      roomId: String(context.room.id),
      roomTitle: '일본 여행 방',
      topic: '교토는 며칠째에 갈까요?',
      isAiGenerated: false,
      reason: null,
      isMultipleChoice: false,
      deadline,
      status: 'open',
      createdBy: { userId: String(context.jaeyoung.user.id), name: '재영' },
      votedCount: 0,
      memberCount: 2,
      canEdit: true,
      canDelete: true,
      myOptionIds: [],
      options: [
        { title: '2일차', description: '유니버설 다음 날', voteCount: 0 },
        { title: '3일차', description: '', voteCount: 0 },
      ],
      participants: [
        { name: '재영', hasVoted: false, isMe: true },
        { name: '민지', hasVoted: false, isMe: false },
      ],
    });

    const messages = [...context.voteRepository.messages.values()];
    expect(messages).toEqual([
      expect.objectContaining({ type: 'vote', content: '교토는 며칠째에 갈까요?' }),
    ]);
  });

  it('AI 초안으로 만들면 isAiGenerated 와 이유를 저장한다', async () => {
    const context = await setup();

    const res = await request(context.app)
      .post(`/rooms/${context.room.id}/votes`)
      .set('Authorization', bearer(context.jaeyoung.accessToken))
      .send({
        ...VOTE_BODY,
        deadline: hoursFromNow(24),
        isAiGenerated: true,
        reason: '교토 일정이 아직 정해지지 않았어요',
      });

    expect(res.body).toMatchObject({
      isAiGenerated: true,
      reason: '교토 일정이 아직 정해지지 않았어요',
    });
  });

  it('로그인하지 않았으면 401, 방 멤버가 아니면 403, 없는 방이면 404', async () => {
    const context = await setup();
    const body = { ...VOTE_BODY, deadline: hoursFromNow(24) };

    const noToken = await request(context.app).post(`/rooms/${context.room.id}/votes`).send(body);
    const notMember = await request(context.app)
      .post(`/rooms/${context.room.id}/votes`)
      .set('Authorization', bearer(context.suhwan.accessToken))
      .send(body);
    const noRoom = await request(context.app)
      .post('/rooms/999/votes')
      .set('Authorization', bearer(context.jaeyoung.accessToken))
      .send(body);

    expect(noToken.body.error.code).toBe('AUTH_REQUIRED');
    expect(notMember.status).toBe(403);
    expect(notMember.body.error.code).toBe('NOT_ROOM_MEMBER');
    expect(noRoom.status).toBe(404);
    expect(noRoom.body.error.code).toBe('NOT_FOUND');
  });

  it('지난 마감 시각이면 400 DEADLINE_IN_PAST', async () => {
    const context = await setup();

    const res = await request(context.app)
      .post(`/rooms/${context.room.id}/votes`)
      .set('Authorization', bearer(context.jaeyoung.accessToken))
      .send({ ...VOTE_BODY, deadline: hoursFromNow(-1) });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('DEADLINE_IN_PAST');
  });

  it('선택지가 1개이거나 같은 선택지가 있으면 400 VALIDATION_FAILED', async () => {
    const context = await setup();
    const send = (options: object[]) =>
      request(context.app)
        .post(`/rooms/${context.room.id}/votes`)
        .set('Authorization', bearer(context.jaeyoung.accessToken))
        .send({ ...VOTE_BODY, options, deadline: hoursFromNow(24) });

    const tooFew = await send([{ title: '2일차' }]);
    const duplicated = await send([{ title: '2일차' }, { title: '2일차' }]);

    expect(tooFew.body.error.code).toBe('VALIDATION_FAILED');
    expect(duplicated.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('GET /votes/:voteId 투표 상세', () => {
  it('방 멤버는 볼 수 있고, 만든 사람이 아니면 canEdit · canDelete 가 false', async () => {
    const context = await setup();
    const { voteId } = await createVote(context);

    const res = await request(context.app)
      .get(`/votes/${voteId}`)
      .set('Authorization', bearer(context.minji.accessToken));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: voteId, canEdit: false, canDelete: false });
  });

  it('방 멤버가 아니면 403, 없는 투표면 404', async () => {
    const context = await setup();
    const { voteId } = await createVote(context);

    const notMember = await request(context.app)
      .get(`/votes/${voteId}`)
      .set('Authorization', bearer(context.suhwan.accessToken));
    const missing = await request(context.app)
      .get('/votes/999')
      .set('Authorization', bearer(context.jaeyoung.accessToken));

    expect(notMember.body.error.code).toBe('NOT_ROOM_MEMBER');
    expect(missing.status).toBe(404);
  });

  it('마감 시각이 지나면 status 가 closed 이고 canEdit 이 false', async () => {
    const context = await setup();
    const { voteId } = await createVote(context);
    const vote = context.voteRepository.votes.get(Number(voteId));
    if (vote) {
      vote.deadlineAt = new Date(Date.now() - HOUR_MS);
    }

    const res = await request(context.app)
      .get(`/votes/${voteId}`)
      .set('Authorization', bearer(context.jaeyoung.accessToken));

    expect(res.body).toMatchObject({ status: 'closed', canEdit: false, canDelete: true });
  });
});

describe('PUT /votes/:voteId/ballot 투표하기', () => {
  it('고른 선택지로 표를 넣고, 다시 보내면 덮어쓴다', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);

    const first = await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);
    const changed = await castBallot(context, context.minji.accessToken, voteId, [optionIds[1]]);

    expect(first.status).toBe(200);
    expect(first.body.myOptionIds).toEqual([optionIds[0]]);
    expect(changed.body).toMatchObject({
      votedCount: 1,
      myOptionIds: [optionIds[1]],
      options: [{ voteCount: 0 }, { voteCount: 1 }],
      participants: [
        { name: '재영', hasVoted: false },
        { name: '민지', hasVoted: true, isMe: true },
      ],
    });
  });

  it('하나만 고르는 투표에 2개를 보내면 400 TOO_MANY_OPTIONS, 여러 개 투표면 된다', async () => {
    const context = await setup();
    const single = await createVote(context);
    const multiple = await createVote(context, { isMultipleChoice: true });

    const rejected = await castBallot(
      context,
      context.minji.accessToken,
      single.voteId,
      single.optionIds,
    );
    const accepted = await castBallot(
      context,
      context.minji.accessToken,
      multiple.voteId,
      multiple.optionIds,
    );

    expect(rejected.body.error.code).toBe('TOO_MANY_OPTIONS');
    expect(accepted.body).toMatchObject({ votedCount: 1, myOptionIds: multiple.optionIds });
  });

  it('다른 투표의 선택지면 400 INVALID_OPTION, 빈 목록이면 400 VALIDATION_FAILED', async () => {
    const context = await setup();
    const first = await createVote(context);
    const second = await createVote(context);

    const otherOption = await castBallot(context, context.minji.accessToken, first.voteId, [
      second.optionIds[0],
    ]);
    const empty = await castBallot(context, context.minji.accessToken, first.voteId, []);

    expect(otherOption.body.error.code).toBe('INVALID_OPTION');
    expect(empty.body.error.code).toBe('VALIDATION_FAILED');
  });

  it('마감된 투표면 409 VOTE_CLOSED', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);
    const vote = context.voteRepository.votes.get(Number(voteId));
    if (vote) {
      vote.deadlineAt = new Date(Date.now() - HOUR_MS);
    }

    const res = await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('VOTE_CLOSED');
  });
});

describe('PATCH /votes/:voteId 투표 수정', () => {
  it('아무도 투표하지 않았으면 주제 · 선택지 · 투표 방식을 모두 바꿀 수 있다', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);

    const res = await updateVote(context, context.jaeyoung.accessToken, voteId, {
      topic: '교토 날짜 정하기',
      options: [
        { id: optionIds[1], title: '3일차', description: '오사카 다음 날' },
        { title: '4일차', description: '마지막 날' },
      ],
      isMultipleChoice: true,
    });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      topic: '교토 날짜 정하기',
      isMultipleChoice: true,
      options: [
        { id: optionIds[1], title: '3일차', description: '오사카 다음 날' },
        { title: '4일차', description: '마지막 날' },
      ],
    });
    // 채팅방의 투표 카드 제목도 바뀐다
    const card = [...context.voteRepository.messages.values()][0];
    expect(card?.content).toBe('교토 날짜 정하기');
  });

  it('한 명이라도 투표했으면 선택지 추가와 마감 연장만 된다', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);
    await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);
    const keptOptions = [
      { id: optionIds[0], ...VOTE_BODY.options[0] },
      { id: optionIds[1], ...VOTE_BODY.options[1] },
    ];
    const laterDeadline = hoursFromNow(48);

    const added = await updateVote(context, context.jaeyoung.accessToken, voteId, {
      options: [...keptOptions, { title: '4일차' }],
      deadline: laterDeadline,
    });

    expect(added.status).toBe(200);
    expect(added.body).toMatchObject({
      deadline: laterDeadline,
      options: [{ voteCount: 1 }, { voteCount: 0 }, { title: '4일차', voteCount: 0 }],
    });
  });

  it('투표가 시작된 뒤 주제 · 투표 방식을 바꾸거나 마감을 앞당기면 409 VOTE_ALREADY_STARTED', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);
    await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);
    const send = (body: object) => updateVote(context, context.jaeyoung.accessToken, voteId, body);

    const topic = await send({ topic: '새 주제' });
    const multiple = await send({ isMultipleChoice: true });
    const earlier = await send({ deadline: hoursFromNow(1) });

    expect(topic.body.error.code).toBe('VOTE_ALREADY_STARTED');
    expect(multiple.body.error.code).toBe('VOTE_ALREADY_STARTED');
    expect(earlier.body.error.code).toBe('VOTE_ALREADY_STARTED');
  });

  it('투표가 시작된 뒤 기존 선택지를 바꾸거나 빼면 409 OPTION_LOCKED', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);
    await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);
    const send = (options: object[]) =>
      updateVote(context, context.jaeyoung.accessToken, voteId, { options });

    // 표가 없는 선택지(3일차)라도 투표가 시작됐으면 잠긴다 (시안 4)
    const removed = await send([{ id: optionIds[0], ...VOTE_BODY.options[0] }, { title: '4일차' }]);
    const renamed = await send([
      { id: optionIds[0], ...VOTE_BODY.options[0] },
      { id: optionIds[1], title: '3일차 저녁' },
    ]);

    expect(removed.body.error.code).toBe('OPTION_LOCKED');
    expect(renamed.body.error.code).toBe('OPTION_LOCKED');
  });

  it('만든 사람이 아니면 403 NOT_VOTE_CREATOR, 빈 body 면 400', async () => {
    const context = await setup();
    const { voteId } = await createVote(context);

    const notCreator = await updateVote(context, context.minji.accessToken, voteId, {
      topic: '새 주제',
    });
    const empty = await updateVote(context, context.jaeyoung.accessToken, voteId, {});

    expect(notCreator.body.error.code).toBe('NOT_VOTE_CREATOR');
    expect(empty.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('DELETE /votes/:voteId 투표 삭제', () => {
  it('만든 사람만 지울 수 있고, 지운 뒤에는 410 VOTE_DELETED', async () => {
    const context = await setup();
    const { voteId } = await createVote(context);
    const remove = (accessToken: string) =>
      request(context.app).delete(`/votes/${voteId}`).set('Authorization', bearer(accessToken));

    const notCreator = await remove(context.minji.accessToken);
    const deleted = await remove(context.jaeyoung.accessToken);
    const again = await remove(context.jaeyoung.accessToken);
    const detail = await request(context.app)
      .get(`/votes/${voteId}`)
      .set('Authorization', bearer(context.minji.accessToken));

    expect(notCreator.body.error.code).toBe('NOT_VOTE_CREATOR');
    expect(deleted.status).toBe(204);
    expect(again.status).toBe(410);
    expect(detail.status).toBe(410);
    expect(detail.body.error.code).toBe('VOTE_DELETED');
  });
});

describe('회원 탈퇴와 투표', () => {
  it('마감 전 투표의 표는 지우고, 마감된 투표의 표는 남긴다', async () => {
    const context = await setup();
    const open = await createVote(context);
    const closed = await createVote(context);
    await castBallot(context, context.minji.accessToken, open.voteId, [open.optionIds[0]]);
    await castBallot(context, context.minji.accessToken, closed.voteId, [closed.optionIds[0]]);
    const closedVote = context.voteRepository.votes.get(Number(closed.voteId));
    if (closedVote) {
      closedVote.deadlineAt = new Date(Date.now() - HOUR_MS);
    }

    const withdraw = await request(context.app)
      .delete('/users/me')
      .set('Authorization', bearer(context.minji.accessToken));
    const getVote = (voteId: string) =>
      request(context.app)
        .get(`/votes/${voteId}`)
        .set('Authorization', bearer(context.jaeyoung.accessToken));
    const openAfter = await getVote(open.voteId);
    const closedAfter = await getVote(closed.voteId);

    expect(withdraw.status).toBe(204);
    expect(openAfter.body).toMatchObject({ votedCount: 0, memberCount: 1 });
    expect(closedAfter.body).toMatchObject({
      votedCount: 1,
      options: [{ voteCount: 1 }, { voteCount: 0 }],
    });
  });
});
