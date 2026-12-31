import { randomUUID } from 'node:crypto';
import type { VoteDetailResponse } from '@sumo-ai/shared';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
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
    .send({ ...VOTE_BODY, clientMessageId: randomUUID(), deadline: hoursFromNow(24), ...body });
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
      .send({ ...VOTE_BODY, clientMessageId: randomUUID(), deadline });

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
        clientMessageId: randomUUID(),
        deadline: hoursFromNow(24),
        isAiGenerated: true,
        reason: '교토 일정이 아직 정해지지 않았어요',
      });

    expect(res.body).toMatchObject({
      isAiGenerated: true,
      reason: '교토 일정이 아직 정해지지 않았어요',
      itemKey: null,
    });
  });

  it('AI 질문 카드에서 만들면 그 질문의 itemKey 를 저장하고, 마감 결과 메시지에도 넣는다', async () => {
    const context = await setup();
    const { voteId } = await createVote(context, { itemKey: 'universal-date' });

    const detail = await request(context.app)
      .get(`/votes/${voteId}`)
      .set('Authorization', bearer(context.minji.accessToken));
    expect(detail.body.itemKey).toBe('universal-date');

    const vote = context.voteRepository.votes.get(Number(voteId));
    if (vote) {
      vote.deadlineAt = new Date(Date.now() - HOUR_MS);
    }
    await context.voteService.closeExpiredVotes();

    const closed = [...context.voteRepository.messages.values()].find(
      (message) => message.type === 'vote_closed',
    );
    expect(closed?.payload).toMatchObject({ voteId: Number(voteId), itemKey: 'universal-date' });
  });

  it('로그인하지 않았으면 401, 방 멤버가 아니면 403, 없는 방이면 404', async () => {
    const context = await setup();
    const body = { ...VOTE_BODY, clientMessageId: randomUUID(), deadline: hoursFromNow(24) };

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

  it('같은 번호로 다시 보내면 새로 만들지 않고 처음 만든 투표를 돌려준다', async () => {
    const context = await setup();
    const clientMessageId = randomUUID();

    const first = await createVote(context, { clientMessageId });
    const again = await createVote(context, { clientMessageId, topic: '고친 주제' });

    expect(again.voteId).toBe(first.voteId);
    expect(context.voteRepository.votes.size).toBe(1);
    expect(context.voteRepository.messages.size).toBe(1);
    expect(context.voteRepository.options.size).toBe(2);
    expect(context.voteRepository.votes.get(Number(first.voteId))?.title).toBe(VOTE_BODY.topic);
  });

  it('다시 보내는 사이 마감 시각이 지났어도 처음 만든 투표를 돌려준다', async () => {
    const context = await setup();
    const clientMessageId = randomUUID();
    const first = await createVote(context, { clientMessageId });
    const vote = context.voteRepository.votes.get(Number(first.voteId));
    if (vote) {
      vote.deadlineAt = new Date(Date.now() - HOUR_MS);
    }

    const again = await createVote(context, { clientMessageId, deadline: hoursFromNow(-1) });

    expect(again.voteId).toBe(first.voteId);
    expect(context.voteRepository.votes.size).toBe(1);
  });

  it('번호가 다르면 내용이 같아도 따로 만들고, 다른 사람이 쓴 같은 번호와도 섞이지 않는다', async () => {
    const context = await setup();
    const clientMessageId = randomUUID();

    await createVote(context, { clientMessageId });
    await createVote(context);
    const other = await request(context.app)
      .post(`/rooms/${context.room.id}/votes`)
      .set('Authorization', bearer(context.minji.accessToken))
      .send({ ...VOTE_BODY, clientMessageId, deadline: hoursFromNow(24) });

    expect(other.status).toBe(201);
    expect(context.voteRepository.votes.size).toBe(3);
  });

  it('번호가 없거나, 다른 방이나 글 메시지에 쓴 번호면 400 이고 투표를 만들지 않는다', async () => {
    const context = await setup();
    const otherRoom = context.voteRepository.addRoom('부산 여행 방', [context.jaeyoung.user.id]);
    const [usedInOtherRoom, usedInText] = [randomUUID(), randomUUID()];
    const send = (roomId: number, clientMessageId?: string) =>
      request(context.app)
        .post(`/rooms/${roomId}/votes`)
        .set('Authorization', bearer(context.jaeyoung.accessToken))
        .send({ ...VOTE_BODY, clientMessageId, deadline: hoursFromNow(24) });
    await send(otherRoom.id, usedInOtherRoom);
    // 투표가 없는 메시지 = 글 메시지
    await context.voteRepository.createCardMessage({
      roomId: context.room.id,
      senderId: context.jaeyoung.user.id,
      topic: '안녕',
      clientMessageId: usedInText,
    });

    for (const clientMessageId of [undefined, usedInOtherRoom, usedInText]) {
      const res = await send(context.room.id, clientMessageId);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
    expect(context.voteRepository.votes.size).toBe(1);
  });

  it('지난 마감 시각이면 400 DEADLINE_IN_PAST', async () => {
    const context = await setup();

    const res = await request(context.app)
      .post(`/rooms/${context.room.id}/votes`)
      .set('Authorization', bearer(context.jaeyoung.accessToken))
      .send({ ...VOTE_BODY, clientMessageId: randomUUID(), deadline: hoursFromNow(-1) });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('DEADLINE_IN_PAST');
  });

  it('선택지가 1개이거나 같은 선택지가 있으면 400 VALIDATION_FAILED', async () => {
    const context = await setup();
    const send = (options: object[]) =>
      request(context.app)
        .post(`/rooms/${context.room.id}/votes`)
        .set('Authorization', bearer(context.jaeyoung.accessToken))
        .send({ ...VOTE_BODY, clientMessageId: randomUUID(), options, deadline: hoursFromNow(24) });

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

  it('선택지 id 앞에 0 이 붙어도 같은 선택지로 본다', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);
    await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);

    const res = await updateVote(context, context.jaeyoung.accessToken, voteId, {
      options: [
        { id: `0${optionIds[0]}`, ...VOTE_BODY.options[0] },
        { id: optionIds[1], ...VOTE_BODY.options[1] },
        { title: '4일차' },
      ],
    });

    expect(res.status).toBe(200);
    expect(res.body.options).toHaveLength(3);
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

  it('마감된 투표를 지우면 그 투표의 결과 메시지에서만 결과를 지운다', async () => {
    const context = await setup();
    const deleted = await createVote(context);
    const kept = await createVote(context);
    for (const { voteId, optionIds } of [deleted, kept]) {
      await castBallot(context, context.jaeyoung.accessToken, voteId, [optionIds[0]]);
      await closeVoteNow(context, context.jaeyoung.accessToken, voteId);
    }

    await request(context.app)
      .delete(`/votes/${deleted.voteId}`)
      .set('Authorization', bearer(context.jaeyoung.accessToken));

    const [deletedMessage, keptMessage] = closedMessages(context);
    // 메시지 줄은 남고 결과만 사라진다
    expect(deletedMessage?.payload).toEqual({ voteId: Number(deleted.voteId), isDeleted: true });
    expect(keptMessage?.payload).toMatchObject({ voteId: Number(kept.voteId), votedCount: 1 });
  });
});

describe('회원 탈퇴와 투표', () => {
  it('탈퇴한 뒤에는 남은 액세스 토큰으로 투표를 보거나 바꿀 수 없다 (404 USER_NOT_FOUND)', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);
    const token = context.minji.accessToken;
    await castBallot(context, token, voteId, [optionIds[0]]);
    await request(context.app).delete('/users/me').set('Authorization', bearer(token));

    const responses = [
      await request(context.app).get(`/votes/${voteId}`).set('Authorization', bearer(token)),
      await castBallot(context, token, voteId, [optionIds[0]]),
      await updateVote(context, token, voteId, { topic: '새 주제' }),
      await request(context.app).delete(`/votes/${voteId}`).set('Authorization', bearer(token)),
      await request(context.app)
        .post(`/rooms/${context.room.id}/votes`)
        .set('Authorization', bearer(token))
        .send({ ...VOTE_BODY, clientMessageId: randomUUID(), deadline: hoursFromNow(24) }),
    ];

    for (const response of responses) {
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe('USER_NOT_FOUND');
    }
    // 탈퇴할 때 지운 표가 다시 생기지 않는다
    expect(context.voteRepository.responses).toHaveLength(0);
  });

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

// 마감 시각을 지난 시각으로 옮긴다 (스케줄러가 마감할 대상이 되게)
function expireVote(context: Setup, voteId: string, hoursAgo = 1): Date {
  const deadlineAt = new Date(Date.now() - hoursAgo * HOUR_MS);
  const vote = context.voteRepository.votes.get(Number(voteId));
  if (vote) {
    vote.deadlineAt = deadlineAt;
  }
  return deadlineAt;
}

function closedMessages(context: Setup) {
  return [...context.voteRepository.messages.values()].filter(
    (message) => message.type === 'vote_closed',
  );
}

describe('투표 마감 스케줄러 (closeExpiredVotes)', () => {
  it('마감 시각이 지난 투표를 마감하고, 채팅방에 결과 메시지를 올린다', async () => {
    const context = await setup();
    // 투표하지 않는 사람이 있어야 모두 투표해서 먼저 마감되지 않는다
    context.voteRepository.joinRoom(context.room.id, context.suhwan.user.id);
    const { voteId, optionIds } = await createVote(context);
    await castBallot(context, context.jaeyoung.accessToken, voteId, [optionIds[0]]);
    await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);
    const deadlineAt = expireVote(context, voteId);

    const closedCount = await context.voteService.closeExpiredVotes();

    expect(closedCount).toBe(1);
    const vote = context.voteRepository.votes.get(Number(voteId));
    // 처리한 시각이 아니라 실제 마감 시각을 적는다
    expect(vote).toMatchObject({
      status: 'closed',
      closedAt: deadlineAt,
      closeReason: 'deadline',
    });

    const [message] = closedMessages(context);
    expect(message).toMatchObject({
      senderId: null,
      content: '교토는 며칠째에 갈까요?',
      payload: {
        voteId: Number(voteId),
        isMultipleChoice: false,
        votedCount: 2,
        memberCount: 3,
        closeReason: 'deadline',
        closedByUserId: null,
        winners: [{ optionId: Number(optionIds[0]), title: '2일차', voteCount: 2 }],
      },
    });
    // 방 목록 미리보기도 결과 메시지로 바뀐다
    expect(context.voteRepository.rooms.get(context.room.id)?.lastMessageId).toBe(message?.id);
  });

  it('동점이면 1위가 여러 개, 아무도 투표하지 않았으면 빈 목록', async () => {
    const context = await setup();
    // 투표하지 않는 사람이 있어야 모두 투표해서 먼저 마감되지 않는다
    context.voteRepository.joinRoom(context.room.id, context.suhwan.user.id);
    const tied = await createVote(context);
    const empty = await createVote(context);
    await castBallot(context, context.jaeyoung.accessToken, tied.voteId, [tied.optionIds[0]]);
    await castBallot(context, context.minji.accessToken, tied.voteId, [tied.optionIds[1]]);
    expireVote(context, tied.voteId, 2);
    expireVote(context, empty.voteId, 1);

    await context.voteService.closeExpiredVotes();

    const payloads = closedMessages(context).map((message) => message.payload);
    expect(payloads).toMatchObject([
      {
        voteId: Number(tied.voteId),
        itemKey: null,
        votedCount: 2,
        winners: [expect.anything(), expect.anything()],
      },
      { voteId: Number(empty.voteId), itemKey: null, votedCount: 0, winners: [] },
    ]);
  });

  it('마감 전에 탈퇴한 사람의 표가 남아 있으면 빼고 세고, 마감 뒤에 탈퇴한 사람의 표는 센다', async () => {
    const context = await setup();
    // 투표하지 않는 사람이 있어야 모두 투표해서 먼저 마감되지 않는다
    context.voteRepository.joinRoom(context.room.id, context.suhwan.user.id);
    const { voteId, optionIds } = await createVote(context);
    await castBallot(context, context.jaeyoung.accessToken, voteId, [optionIds[0]]);
    await castBallot(context, context.minji.accessToken, voteId, [optionIds[1]]);
    const deadlineAt = expireVote(context, voteId);
    // 탈퇴 처리에서 표 정리가 빠진 상황: 개인정보만 지우고 표는 남긴다
    await context.userRepository.anonymize(
      context.minji.user.id,
      new Date(deadlineAt.getTime() - HOUR_MS),
    );
    await context.userRepository.anonymize(
      context.jaeyoung.user.id,
      new Date(deadlineAt.getTime() + 1),
    );

    await context.voteService.closeExpiredVotes();

    expect(closedMessages(context)[0]?.payload).toMatchObject({
      votedCount: 1,
      winners: [{ optionId: Number(optionIds[0]), voteCount: 1 }],
    });
  });

  it('마감 전 투표와 지운 투표는 건드리지 않는다', async () => {
    const context = await setup();
    const open = await createVote(context);
    const deleted = await createVote(context);
    await request(context.app)
      .delete(`/votes/${deleted.voteId}`)
      .set('Authorization', bearer(context.jaeyoung.accessToken));
    expireVote(context, deleted.voteId);

    const closedCount = await context.voteService.closeExpiredVotes();

    expect(closedCount).toBe(0);
    expect(context.voteRepository.votes.get(Number(open.voteId))?.status).toBe('open');
    expect(context.voteRepository.votes.get(Number(deleted.voteId))?.status).toBe('open');
    expect(closedMessages(context)).toHaveLength(0);
  });

  it('여러 번 돌아도 한 번만 마감하고 결과 메시지도 하나만 올린다', async () => {
    const context = await setup();
    const { voteId } = await createVote(context);
    expireVote(context, voteId);

    const first = await context.voteService.closeExpiredVotes();
    const second = await context.voteService.closeExpiredVotes();

    expect([first, second]).toEqual([1, 0]);
    expect(closedMessages(context)).toHaveLength(1);
  });

  it('오래된 투표 50개가 계속 실패해도 그 뒤의 투표는 마감한다', async () => {
    const context = await setup();
    const { voteId } = await createVote(context);
    expireVote(context, voteId, 1);
    const [saved] = context.voteRepository.votes.values();
    if (!saved) {
      throw new Error('투표가 저장되지 않았다');
    }
    const brokenIds = new Set(Array.from({ length: 50 }, (_, index) => 1000 + index));
    for (const id of brokenIds) {
      context.voteRepository.votes.set(id, {
        ...saved,
        id,
        deadlineAt: new Date(Date.now() - 2 * HOUR_MS),
      });
    }
    const lockById = context.voteRepository.lockById.bind(context.voteRepository);
    const lockSpy = vi.spyOn(context.voteRepository, 'lockById').mockImplementation(async (id) => {
      if (brokenIds.has(id)) {
        throw new Error('마감 실패');
      }
      return lockById(id);
    });
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const closedCount = await context.voteService.closeExpiredVotes();
    errorSpy.mockRestore();

    expect(closedCount).toBe(1);
    expect(context.voteRepository.votes.get(Number(voteId))?.status).toBe('closed');
    // 실패한 투표를 같은 차례에 되풀이하지 않는다
    expect(lockSpy).toHaveBeenCalledTimes(51);
  });

  it('마감된 뒤에는 상세가 closed 이고 투표하기는 409 VOTE_CLOSED', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);
    expireVote(context, voteId);
    await context.voteService.closeExpiredVotes();

    const detail = await request(context.app)
      .get(`/votes/${voteId}`)
      .set('Authorization', bearer(context.minji.accessToken));
    const ballot = await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);

    expect(detail.body).toMatchObject({ status: 'closed', canEdit: false });
    expect(ballot.body.error.code).toBe('VOTE_CLOSED');
  });
});

function closeVoteNow(context: Setup, accessToken: string, voteId: string) {
  return request(context.app)
    .post(`/votes/${voteId}/close`)
    .set('Authorization', bearer(accessToken));
}

describe('POST /votes/:voteId/close 지금 투표 마감하기', () => {
  it('만든 사람이 마감하면 마감된 투표를 돌려주고, 누가 마감했는지 결과 메시지에 남긴다', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);
    await castBallot(context, context.jaeyoung.accessToken, voteId, [optionIds[1]]);

    const res = await closeVoteNow(context, context.jaeyoung.accessToken, voteId);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: 'closed',
      closeReason: 'owner',
      canClose: false,
      canEdit: false,
      canDelete: true,
    });
    // 마감 시간이 아니라 실제로 마감한 시각
    expect(new Date(res.body.closedAt).getTime()).toBeLessThan(
      new Date(res.body.deadline).getTime(),
    );
    expect(closedMessages(context).map((message) => message.payload)).toMatchObject([
      {
        closeReason: 'owner',
        closedByUserId: context.jaeyoung.user.id,
        votedCount: 1,
        memberCount: 2,
        winners: [{ title: '3일차', voteCount: 1 }],
      },
    ]);
  });

  it('만든 사람이 아니면 403, 이미 마감됐으면 409 이고 결과 메시지는 하나뿐이다', async () => {
    const context = await setup();
    const { voteId } = await createVote(context);

    const byOther = await closeVoteNow(context, context.minji.accessToken, voteId);
    expect(byOther.status).toBe(403);
    expect(closedMessages(context)).toHaveLength(0);

    await closeVoteNow(context, context.jaeyoung.accessToken, voteId);
    const again = await closeVoteNow(context, context.jaeyoung.accessToken, voteId);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('VOTE_CLOSED');
    expect(closedMessages(context)).toHaveLength(1);
  });

  it('일찍 마감한 투표의 표는 그 뒤에 탈퇴해도 남는다', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);
    await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);
    await closeVoteNow(context, context.jaeyoung.accessToken, voteId);

    await request(context.app)
      .delete('/users/me')
      .set('Authorization', bearer(context.minji.accessToken));

    expect(context.voteRepository.responses).toHaveLength(1);
  });

  it('없는 투표는 404, 지운 투표는 410', async () => {
    const context = await setup();
    const { voteId } = await createVote(context);
    await request(context.app)
      .delete(`/votes/${voteId}`)
      .set('Authorization', bearer(context.jaeyoung.accessToken));

    expect((await closeVoteNow(context, context.jaeyoung.accessToken, '999999')).status).toBe(404);
    expect((await closeVoteNow(context, context.jaeyoung.accessToken, voteId)).status).toBe(410);
  });
});

describe('모두 투표하면 자동 마감', () => {
  it('마지막 멤버가 투표하면 바로 마감되고, 그 응답이 closed 다', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);

    const first = await castBallot(context, context.jaeyoung.accessToken, voteId, [optionIds[0]]);
    const last = await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);
    const change = await castBallot(context, context.minji.accessToken, voteId, [optionIds[1]]);

    expect(first.body).toMatchObject({ status: 'open', closedAt: null, closeReason: null });
    expect(last.body).toMatchObject({ status: 'closed', closeReason: 'all_voted' });
    expect(change.status).toBe(409);
    expect(closedMessages(context).map((message) => message.payload)).toMatchObject([
      { closeReason: 'all_voted', closedByUserId: null, votedCount: 2, memberCount: 2 },
    ]);
  });

  it('다중 선택은 표 수가 아니라 사람 수로 센다', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context, { isMultipleChoice: true });
    const res = await castBallot(context, context.jaeyoung.accessToken, voteId, optionIds);
    expect(res.body).toMatchObject({ status: 'open', votedCount: 1 });
  });

  it('투표하고 나간 사람은 세지 않아서, 지금 있는 사람이 남았으면 마감하지 않는다', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context);
    context.voteRepository.joinRoom(context.room.id, context.suhwan.user.id);
    await castBallot(context, context.suhwan.accessToken, voteId, [optionIds[0]]);
    context.voteRepository.leaveRoom(context.room.id, context.suhwan.user.id);

    // 투표한 사람은 2명이지만, 방에 있는 민지가 아직이다
    const res = await castBallot(context, context.jaeyoung.accessToken, voteId, [optionIds[0]]);
    expect(res.body).toMatchObject({ status: 'open', votedCount: 2, memberCount: 2 });
  });

  it('방에 혼자 있으면 투표해도 마감하지 않는다', async () => {
    const context = await setup();
    context.voteRepository.leaveRoom(context.room.id, context.minji.user.id);
    const { voteId, optionIds } = await createVote(context);
    const res = await castBallot(context, context.jaeyoung.accessToken, voteId, [optionIds[0]]);
    expect(res.body.status).toBe('open');
  });
});

describe('AI 요약에 넣을 투표 결과 (listClosedResults)', () => {
  const ITEM_KEY = 'kyoto-day';

  it('1위가 하나면 그 선택지가 답이다. 다른 방의 결과와 섞이지 않는다', async () => {
    const context = await setup();
    const otherRoom = context.voteRepository.addRoom('다른 방', [context.jaeyoung.user.id]);
    const { voteId, optionIds } = await createVote(context, { itemKey: ITEM_KEY });
    await castBallot(context, context.minji.accessToken, voteId, [optionIds[1]]);

    // 아직 마감 전이면 결과가 없다
    expect(await context.voteService.listClosedResults(context.room.id)).toEqual([]);

    await closeVoteNow(context, context.jaeyoung.accessToken, voteId);

    expect(await context.voteService.listClosedResults(context.room.id)).toEqual([
      { itemKey: ITEM_KEY, topic: VOTE_BODY.topic, answer: '3일차' },
    ]);
    expect(await context.voteService.listClosedResults(otherRoom.id)).toEqual([]);
  });

  it('동점이면 1위를 모두 적고 (동점) 을 붙인다', async () => {
    const context = await setup();
    const { voteId, optionIds } = await createVote(context, { itemKey: ITEM_KEY });
    await castBallot(context, context.jaeyoung.accessToken, voteId, [optionIds[0]]);
    // 두 명이 모두 투표해서 바로 마감된다
    await castBallot(context, context.minji.accessToken, voteId, [optionIds[1]]);

    expect(await context.voteService.listClosedResults(context.room.id)).toMatchObject([
      { itemKey: ITEM_KEY, answer: '2일차, 3일차 (동점)' },
    ]);
  });

  it('아무도 투표하지 않았으면 answer 가 null 이다', async () => {
    const context = await setup();
    const { voteId } = await createVote(context, { itemKey: ITEM_KEY });
    await closeVoteNow(context, context.jaeyoung.accessToken, voteId);

    expect(await context.voteService.listClosedResults(context.room.id)).toMatchObject([
      { itemKey: ITEM_KEY, answer: null },
    ]);
  });

  it('직접 만든 투표와 삭제한 투표는 뺀다', async () => {
    const context = await setup();
    const manual = await createVote(context);
    const deleted = await createVote(context, { itemKey: ITEM_KEY });
    for (const { voteId, optionIds } of [manual, deleted]) {
      await castBallot(context, context.minji.accessToken, voteId, [optionIds[0]]);
      await closeVoteNow(context, context.jaeyoung.accessToken, voteId);
    }
    expect(await context.voteService.listClosedResults(context.room.id)).toHaveLength(1);

    const res = await request(context.app)
      .delete(`/votes/${deleted.voteId}`)
      .set('Authorization', bearer(context.jaeyoung.accessToken));

    expect(res.status).toBe(204);
    expect(await context.voteService.listClosedResults(context.room.id)).toEqual([]);
  });

  it('같은 질문으로 다시 투표했으면 나중 결과만 남는다', async () => {
    const context = await setup();
    for (const index of [0, 1] as const) {
      const { voteId, optionIds } = await createVote(context, { itemKey: ITEM_KEY });
      await castBallot(context, context.minji.accessToken, voteId, [optionIds[index]]);
      await closeVoteNow(context, context.jaeyoung.accessToken, voteId);
    }

    expect(await context.voteService.listClosedResults(context.room.id)).toMatchObject([
      { itemKey: ITEM_KEY, answer: '3일차' },
    ]);
  });

  it('먼저 끝난 투표의 마감 처리가 늦어도, 실제로 나중에 마감된 결과를 쓴다', async () => {
    const context = await setup();
    const early = await createVote(context, { itemKey: ITEM_KEY });
    const late = await createVote(context, { itemKey: ITEM_KEY });
    await castBallot(context, context.minji.accessToken, early.voteId, [early.optionIds[0]]);
    await castBallot(context, context.minji.accessToken, late.voteId, [late.optionIds[1]]);
    const earlyVote = context.voteRepository.votes.get(Number(early.voteId));
    if (!earlyVote) {
      throw new Error('투표가 있어야 합니다.');
    }
    // early 는 30초 전에 마감 시각이 지났지만, 스케줄러가 돌기 전에 late 를 직접 마감한다
    earlyVote.deadlineAt = new Date(Date.now() - 30_000);
    await closeVoteNow(context, context.jaeyoung.accessToken, late.voteId);
    expect(await context.voteService.closeExpiredVotes()).toBe(1);

    expect(await context.voteService.listClosedResults(context.room.id)).toMatchObject([
      { itemKey: ITEM_KEY, answer: '3일차' },
    ]);
  });
});
