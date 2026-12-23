// 개발용 시드. 루트에서 `pnpm db:seed` 로 실행한다.
// 로컬 DB 의 데이터를 전부 지우고 다시 넣는다. 중간에 실패하면 지우기 전 상태로 돌아간다.
import { faker } from '@faker-js/faker';
import { env } from '#common/config/env.ts';
import { createDb, type Db } from '#providers';
import {
  CONSENT_TYPES,
  DIALOGUES,
  EXTRA_NICKNAMES,
  EXTRA_ROOM_TITLES,
  LONG_ROOM_TITLE,
  TRIP_AI_MESSAGES,
  TRIP_SUMMARY,
  VOTE_TEMPLATES,
} from './seed-data.ts';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', 'db'];
// 무작위로 고르는 값(멤버 · 대화 · 표)을 실행할 때마다 같게 만든다
const FAKER_SEED = 99;
const TERMS_VERSION = '2026-12-01';
const LONG_ROOM_MESSAGE_COUNT = 300;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

type Orm = Db['orm']['public'];
type User = { id: number; deletedAt: Date | null };

type VoteInput = {
  roomId: number;
  title: string;
  creator: User;
  source: 'manual' | 'ai';
  reason?: string;
  isMultiSelect?: boolean;
  createdAt: Date;
  deadlineAt: Date;
  options: { label: string; description?: string; voters: User[] }[];
};

class Seeder {
  readonly #orm: Orm;
  readonly #now = Date.now();

  constructor(orm: Orm) {
    this.#orm = orm;
  }

  async run() {
    await this.#reset();

    const [jaeyoung, minji, suhwan, jiwoo, ...others] = await this.#createUsers([
      '재영',
      '민지',
      '수환',
      '지우',
      ...EXTRA_NICKNAMES,
    ]);
    if (!jaeyoung || !minji || !suhwan || !jiwoo) throw new Error('사용자를 만들지 못했습니다.');
    // 탈퇴한 사람. 개인정보를 비우고 줄만 남긴 상태
    const withdrawn = await this.#orm.User.create({
      provider: 'google',
      createdAt: this.#ago(30 * DAY_MS),
      deletedAt: this.#ago(DAY_MS),
    });

    // 화면을 하나씩 확인하려고 내용을 정해 둔 방. 채팅방 목록 맨 위에 보인다.
    await this.#seedTripRoom(jaeyoung, minji, suhwan, jiwoo);
    await this.#seedMovieRoom(jaeyoung, minji, jiwoo);
    await this.#seedWorkoutRoom(jaeyoung, suhwan);
    await this.#seedClubRoom([jaeyoung, minji, suhwan, jiwoo], withdrawn);

    // 양을 늘리려고 무작위로 채운 방. 재영은 모든 방에 들어 있다.
    const people = [minji, suhwan, jiwoo, ...others];
    await this.#seedRandomRoom({
      title: LONG_ROOM_TITLE,
      members: [jaeyoung, ...people.slice(0, 5)],
      messageCount: LONG_ROOM_MESSAGE_COUNT,
      lastMessageAt: this.#ago(3 * DAY_MS),
    });
    for (const [index, title] of EXTRA_ROOM_TITLES.entries()) {
      await this.#seedRandomRoom({
        title,
        members: [jaeyoung, ...faker.helpers.arrayElements(people, { min: 2, max: 6 })],
        messageCount: faker.number.int({ min: 5, max: 30 }),
        lastMessageAt: this.#ago((4 + index) * DAY_MS),
      });
    }
  }

  // --- 공통 ---

  #ago(ms: number) {
    return new Date(this.#now - ms);
  }

  #later(ms: number) {
    return new Date(this.#now + ms);
  }

  // 한국 날짜로 며칠 뒤인지 (YYYY-MM-DD)
  #dateAfter(days: number) {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(
      this.#later(days * DAY_MS),
    );
  }

  // 방을 지우면 멤버 · 메시지 · 투표 등이, 사용자를 지우면 동의 · 설정 등이 같이 지워진다.
  // 방이 지워져도 남는 신고 · 확정 · AI 사용 기록은 먼저 지운다.
  // Prisma 는 조건 없는 삭제를 막으므로 모든 줄에 맞는 조건을 준다.
  async #reset() {
    await this.#orm.Report.where((row) => row.id.isNotNull()).deleteAndCount();
    await this.#orm.Confirmation.where((row) => row.id.isNotNull()).deleteAndCount();
    await this.#orm.AiUsageLog.where((row) => row.id.isNotNull()).deleteAndCount();
    await this.#orm.Room.where((row) => row.id.isNotNull()).deleteAndCount();
    await this.#orm.User.where((row) => row.id.isNotNull()).deleteAndCount();
  }

  async #createUsers(nicknames: string[]) {
    const createdAt = this.#ago(60 * DAY_MS);
    const users = await this.#orm.User.createAll(
      nicknames.map((nickname, index) => ({
        provider: 'google',
        providerUserId: `seed-${index + 1}`,
        nickname,
        email: `user${index + 1}@example.com`,
        createdAt,
      })),
    );
    await this.#orm.UserConsent.createAll(
      users.flatMap((user) =>
        CONSENT_TYPES.map((type) => ({
          userId: user.id,
          type,
          version: TERMS_VERSION,
          // push 만 선택 항목이다
          agreed: type !== 'push' || faker.datatype.boolean({ probability: 0.8 }),
          agreedAt: createdAt,
        })),
      ),
    );
    await this.#orm.UserNotificationSetting.createAll(users.map((user) => ({ userId: user.id })));
    return users;
  }

  async #createRoom(title: string, owner: User, createdAt: Date) {
    return await this.#orm.Room.create({
      title,
      inviteCode: faker.string.alphanumeric({ length: 10, casing: 'upper' }),
      inviteExpiresAt: new Date(createdAt.getTime() + 7 * DAY_MS),
      ownerId: owner.id,
      createdAt,
    });
  }

  async #say(roomId: number, sender: User, content: string, createdAt: Date) {
    return await this.#orm.Message.create({
      roomId,
      senderType: 'user',
      senderId: sender.id,
      type: 'text',
      content,
      createdAt,
    });
  }

  async #aiSay(roomId: number, content: string, createdAt: Date) {
    return await this.#orm.Message.create({
      roomId,
      senderType: 'ai',
      type: 'text',
      content,
      createdAt,
    });
  }

  // 투표 카드 메시지를 먼저 만들고 투표를 연결한다. 마감 시각이 지났으면 끝난 투표로 넣는다.
  async #createVote({ options, creator, ...input }: VoteInput) {
    const message = await this.#orm.Message.create({
      roomId: input.roomId,
      senderType: 'user',
      senderId: creator.id,
      type: 'vote',
      content: input.title,
      createdAt: input.createdAt,
    });
    const isClosed = input.deadlineAt.getTime() <= this.#now;
    const vote = await this.#orm.Vote.create({
      ...input,
      messageId: message.id,
      createdBy: creator.id,
      status: isClosed ? 'closed' : 'open',
      closedAt: isClosed ? input.deadlineAt : null,
    });
    for (const [position, { voters, ...option }] of options.entries()) {
      const { id: optionId } = await this.#orm.VoteOption.create({
        ...option,
        voteId: vote.id,
        position,
      });
      await this.#orm.VoteResponse.createAll(
        voters.map((voter) => ({
          voteId: vote.id,
          optionId,
          userId: voter.id,
          createdAt: input.createdAt,
        })),
      );
    }
    return message;
  }

  // 멤버를 넣고 목록 미리보기용 마지막 메시지를 채운다.
  // 첫 번째 멤버(재영)만 lastReadId 까지 읽었고, 나머지는 모두 읽은 것으로 둔다.
  async #finishRoom(
    room: { id: number; createdAt: Date },
    members: User[],
    last: { id: number; createdAt: Date },
    { lastReadId = last.id, isMuted = false } = {},
  ) {
    await this.#orm.RoomMember.createAll(
      members.map((member, index) => ({
        roomId: room.id,
        userId: member.id,
        lastReadMessageId: index === 0 ? lastReadId : last.id,
        isMuted: index === 0 && isMuted,
        joinedAt: room.createdAt,
        leftAt: member.deletedAt,
      })),
    );
    await this.#orm.Room.where({ id: room.id }).update({
      lastMessageId: last.id,
      lastMessageAt: last.createdAt,
    });
  }

  // --- 내용을 정해 둔 방 ---

  // 정리본 · 진행 중인 AI 투표 · 안 읽은 메시지 3개 · 나만 보는 AI 대화
  async #seedTripRoom(jaeyoung: User, minji: User, suhwan: User, jiwoo: User) {
    const room = await this.#createRoom('일본 여행 방', jaeyoung, this.#ago(2 * DAY_MS));
    await this.#say(
      room.id,
      minji,
      '1월 셋째 주에 오사카 3박 4일 어때? 유니버설은 꼭 가고 싶어.',
      this.#ago(20 * MINUTE_MS),
    );
    await this.#say(
      room.id,
      suhwan,
      '좋아! 난 교토 하루 넣고 싶어. 시장 먹방도.',
      this.#ago(18 * MINUTE_MS),
    );
    await this.#say(
      room.id,
      jaeyoung,
      '숙소는 난바 쪽이면 이동 편할 듯.',
      this.#ago(17 * MINUTE_MS),
    );
    const lastRead = await this.#say(
      room.id,
      jiwoo,
      '난 다 좋아. 예산만 너무 안 높으면!',
      this.#ago(16 * MINUTE_MS),
    );
    const analyzed = await this.#aiSay(
      room.id,
      '대화를 정리해 3박 4일 일정 초안을 만들고, 추가 의견 3개를 붙였어요.',
      this.#ago(15 * MINUTE_MS),
    );
    await this.#createVote({
      roomId: room.id,
      title: '유니버설은 언제 갈까요?',
      creator: minji,
      source: 'ai',
      reason: '반대 의견에서 만든 투표',
      createdAt: this.#ago(10 * MINUTE_MS),
      deadlineAt: this.#later(7 * HOUR_MS),
      options: [
        { label: '1일차 금요일', description: '평일이라 대기 시간이 짧아요', voters: [minji] },
        {
          label: '2일차 토요일',
          description: '원래 계획 · 주말이라 붐빌 수 있어요',
          voters: [suhwan],
        },
      ],
    });
    const last = await this.#aiSay(
      room.id,
      '2일차 일정에 반대 의견이 있어요',
      this.#ago(MINUTE_MS),
    );
    await this.#finishRoom(room, [jaeyoung, minji, suhwan, jiwoo], last, {
      lastReadId: lastRead.id,
    });

    await this.#orm.RoomSummary.create({
      roomId: room.id,
      version: 1,
      lastMessageId: analyzed.id,
      analyzedAt: analyzed.createdAt,
      data: TRIP_SUMMARY,
    });
    await this.#orm.AiMessage.createAll(
      TRIP_AI_MESSAGES.map((message, index) => ({
        ...message,
        roomId: room.id,
        userId: jaeyoung.id,
        createdAt: this.#ago((8 - index) * MINUTE_MS),
      })),
    );
    // userId 가 없는 줄은 자동 분석
    await this.#orm.AiUsageLog.createAll(
      (
        [
          {
            kind: 'analyze',
            userId: null,
            inputTokens: 1200,
            outputTokens: 350,
            status: 'success',
          },
          {
            kind: 'chat',
            userId: jaeyoung.id,
            inputTokens: 900,
            outputTokens: 180,
            status: 'success',
          },
          { kind: 'analyze', userId: null, inputTokens: 0, outputTokens: 0, status: 'failed' },
        ] as const
      ).map((log) => ({ ...log, roomId: room.id, model: 'seed-model' })),
    );
  }

  // 날짜가 정해진 확정 카드
  async #seedMovieRoom(jaeyoung: User, minji: User, jiwoo: User) {
    const room = await this.#createRoom('영화 약속 방', jaeyoung, this.#ago(5 * DAY_MS));
    const confirmation = await this.#orm.Confirmation.create({
      roomId: room.id,
      confirmedBy: jaeyoung.id,
      lines: ['같이 영화 보러 가요', '용산에서 만나요', '예매는 민지가 맡아요'],
      dateStatus: 'fixed',
      startDate: this.#dateAfter(3),
      endDate: this.#dateAfter(3),
      summaryVersion: 1,
      confirmedAt: this.#ago(2 * HOUR_MS),
    });
    await this.#orm.Message.create({
      roomId: room.id,
      senderType: 'user',
      senderId: jaeyoung.id,
      type: 'confirm',
      payload: { confirmationId: confirmation.id },
      createdAt: confirmation.confirmedAt,
    });
    const last = await this.#say(room.id, minji, '저녁 7시 괜찮아?', this.#ago(HOUR_MS));
    await this.#finishRoom(room, [jaeyoung, minji, jiwoo], last);
  }

  // 여러 개 고르는 투표 · 재영이 알림을 끈 방 · 정리 실패
  async #seedWorkoutRoom(jaeyoung: User, suhwan: User) {
    const room = await this.#createRoom('주간 운동 루틴 방', suhwan, this.#ago(8 * DAY_MS));
    const voteCard = await this.#createVote({
      roomId: room.id,
      title: '무슨 요일에 운동할까요?',
      creator: suhwan,
      source: 'manual',
      isMultiSelect: true,
      createdAt: this.#ago(DAY_MS + HOUR_MS),
      deadlineAt: this.#later(2 * DAY_MS),
      options: [
        { label: '월요일', voters: [suhwan] },
        { label: '수요일', voters: [suhwan, jaeyoung] },
        { label: '금요일', voters: [] },
      ],
    });
    const last = await this.#aiSay(room.id, 'A안·B안 시간표 중 골라 주세요', this.#ago(DAY_MS));
    await this.#finishRoom(room, [jaeyoung, suhwan], last, {
      lastReadId: voteCard.id,
      isMuted: true,
    });
    await this.#orm.RoomSummary.create({
      roomId: room.id,
      status: 'failed',
      failedCode: 'AI_TIMEOUT',
      data: { lines: [], questions: [], suggestions: [] },
    });
  }

  // 끝난 투표 · 탈퇴한 사람의 메시지와 표 · 신고
  async #seedClubRoom([jaeyoung, minji, suhwan, jiwoo]: [User, User, User, User], withdrawn: User) {
    const room = await this.#createRoom('동아리 아이디어 회의', jaeyoung, this.#ago(12 * DAY_MS));
    const spam = await this.#say(
      room.id,
      withdrawn,
      '이 링크 들어오면 공짜로 줘요',
      this.#ago(5 * DAY_MS),
    );
    await this.#createVote({
      roomId: room.id,
      title: '축제 부스 주제는?',
      creator: jaeyoung,
      source: 'manual',
      createdAt: this.#ago(4 * DAY_MS),
      deadlineAt: this.#ago(3 * DAY_MS),
      options: [
        { label: '타로 카페', voters: [minji, jiwoo, withdrawn] },
        { label: '미니 게임', voters: [jaeyoung] },
      ],
    });
    const last = await this.#say(
      room.id,
      jiwoo,
      '축제 부스 주제 하나 더 생각해 왔어',
      this.#ago(2 * DAY_MS),
    );
    await this.#finishRoom(room, [jaeyoung, minji, suhwan, jiwoo, withdrawn], last);
    await this.#orm.Report.create({
      reporterId: minji.id,
      roomId: room.id,
      targetType: 'message',
      targetId: spam.id,
      snapshot: { target: { id: spam.id, content: spam.content }, before: [], after: [] },
    });
  }

  // --- 무작위로 채운 방 ---

  async #seedRandomRoom({
    title,
    members,
    messageCount,
    lastMessageAt,
  }: {
    title: string;
    members: User[];
    messageCount: number;
    lastMessageAt: Date;
  }) {
    // 뒤에서부터 1~10분 간격으로 거슬러 올라가며 시각을 정한다
    const times = [lastMessageAt.getTime()];
    while (times.length < messageCount) {
      times.unshift(times[0]! - faker.number.int({ min: 1, max: 10 }) * MINUTE_MS);
    }
    const startedAt = times[0]!;

    const owner = faker.helpers.arrayElement(members);
    const room = await this.#createRoom(title, owner, new Date(startedAt - DAY_MS));

    // 셋 중 한 방꼴로 대화 전에 투표를 하나 넣는다
    if (faker.datatype.boolean({ probability: 1 / 3 })) {
      await this.#seedRandomVote(room.id, members, new Date(startedAt - HOUR_MS));
    }

    const lines = this.#pickLines(members, messageCount);
    const messages = await this.#orm.Message.createAll(
      lines.map(({ sender, text }, index) => ({
        roomId: room.id,
        senderType: sender ? ('user' as const) : ('ai' as const),
        senderId: sender?.id ?? null,
        type: 'text',
        content: text,
        createdAt: new Date(times[index]!),
      })),
    );

    const last = messages.at(-1)!;
    const unreadCount = faker.helpers.arrayElement([0, 0, 0, 1, 2, 4]);
    await this.#finishRoom(room, members, last, {
      lastReadId: messages.at(-1 - unreadCount)!.id,
      isMuted: faker.datatype.boolean({ probability: 0.2 }),
    });
  }

  // 대화 묶음을 섞어 이어 붙인다. 모자라면 다시 섞어서 반복한다.
  #pickLines(members: User[], count: number) {
    const lines: { sender: User | null; text: string }[] = [];
    while (lines.length < count) {
      for (const dialogue of faker.helpers.shuffle(DIALOGUES)) {
        const speakers = faker.helpers.shuffle(members);
        for (const { speaker, text } of dialogue) {
          lines.push({ sender: speaker === 'ai' ? null : speakers[speaker]!, text });
        }
      }
    }
    return lines.slice(0, count);
  }

  async #seedRandomVote(roomId: number, members: User[], createdAt: Date) {
    const template = faker.helpers.arrayElement(VOTE_TEMPLATES);
    const options = template.options.map((option) => ({ ...option, voters: [] as User[] }));
    for (const member of members) {
      // 아직 투표하지 않은 사람도 남긴다
      if (faker.datatype.boolean({ probability: 0.25 })) continue;
      const max = template.isMultiSelect ? options.length : 1;
      for (const option of faker.helpers.arrayElements(options, { min: 1, max })) {
        option.voters.push(member);
      }
    }
    await this.#createVote({
      ...template,
      roomId,
      creator: faker.helpers.arrayElement(members),
      source: 'manual',
      createdAt,
      deadlineAt: new Date(createdAt.getTime() + DAY_MS),
      options,
    });
  }
}

const { hostname } = new URL(env.databaseUrl);
if (!LOCAL_HOSTS.includes(hostname)) {
  throw new Error(`시드는 로컬 DB 에만 넣을 수 있습니다. (지금 DB 주소: ${hostname})`);
}

faker.seed(FAKER_SEED);
const db = createDb({ env });
try {
  await db.transaction((tx) => new Seeder(tx.orm.public).run());
  console.log('[seed] 데이터를 지우고 시드를 다시 넣었습니다.');
} finally {
  await db.close();
}
