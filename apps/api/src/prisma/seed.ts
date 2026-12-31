// 개발용 시드. 루트에서 `pnpm db:seed` 로 실행한다.
// 로컬 DB 의 데이터를 전부 지우고 다시 넣는다. 중간에 실패하면 지우기 전 상태로 돌아간다.
import { faker } from '@faker-js/faker';
import { isValidPassword, normalizeEmail, PASSWORD_RULE_MESSAGE } from '@sumo-ai/shared';
import { Client } from 'pg';
import { env } from '#common/config/env.ts';
import { EMAIL_PROVIDER } from '#common/utils/email-conflict.util.ts';
import { hashPassword } from '#common/utils/password.util.ts';
import { createDb, type Db } from '#providers';
import {
  AI_CHATS,
  CONFIRMATION_LINES,
  CONSENT_TYPES,
  DIALOGUES,
  EXTRA_NICKNAMES,
  EXTRA_ROOM_TITLES,
  LONG_ROOM_TITLE,
  SUMMARY_TEMPLATES,
  TRIP_AI_MESSAGES,
  TRIP_SUMMARY,
  VOTE_TEMPLATES,
} from './seed-data.ts';

// 이메일 로그인으로 들어가는 관리자. dev 서버와 같은 계정을 쓰려고 pnpm seed:admin 과 같은 env 값을 읽는다.
// 저장소가 공개라서 값을 코드에 적지 않는다.
const { ADMIN_EMAIL = '', ADMIN_PASSWORD = '', ADMIN_NAME = '' } = process.env;
const hasEmailAdmin = ADMIN_EMAIL !== '' && ADMIN_PASSWORD !== '' && ADMIN_NAME !== '';
const LOCAL_HOSTS = ['localhost', '127.0.0.1', 'db'];
// 무작위로 고르는 값(멤버 · 대화 · 표)을 실행할 때마다 같게 만든다
const FAKER_SEED = 99;
const TERMS_VERSION = '2026-12-01';
const LONG_ROOM_MESSAGE_COUNT = 300;
const REPORT_COUNT = 30;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

type Orm = Db['orm']['public'];
type User = { id: number; deletedAt: Date | null };
type Room = { id: number; createdAt: Date };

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
  // 사람이 보낸 메시지와 그 방의 다른 멤버. 신고를 만들 때 쓴다.
  readonly #reportables: {
    message: { id: number; roomId: number; content: string | null; createdAt: Date };
    sender: User;
    others: User[];
  }[] = [];

  constructor(orm: Orm) {
    this.#orm = orm;
  }

  async run() {
    await this.#reset();
    await this.#createAdmins();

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
    await this.#seedRandomReports();
  }

  // --- 공통 ---

  #ago(ms: number) {
    return new Date(this.#now - ms);
  }

  #later(ms: number) {
    return new Date(this.#now + ms);
  }

  // from 부터 지금 사이의 무작위 시각
  #between(from: Date) {
    return faker.date.between({ from, to: this.#now });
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

  // 관리자 두 명: 개발용 로그인 버튼으로 들어가는 계정과, 이메일 + 비밀번호로 들어가는 계정(env 에 값이 있을 때만).
  // 개발용 로그인 목록(앞에서부터 10명)에 보이도록 맨 먼저 만든다.
  async #createAdmins() {
    const createdAt = this.#ago(60 * DAY_MS);
    const admins = [
      await this.#orm.User.create({
        provider: 'google',
        providerUserId: 'seed-admin',
        nickname: '관리자',
        email: 'seed-admin@example.com',
        role: 'admin',
        createdAt,
      }),
    ];
    if (hasEmailAdmin) {
      admins.push(
        await this.#orm.User.create({
          provider: EMAIL_PROVIDER,
          nickname: ADMIN_NAME.trim(),
          email: normalizeEmail(ADMIN_EMAIL),
          passwordHash: await hashPassword(ADMIN_PASSWORD),
          role: 'admin',
          createdAt,
        }),
      );
    }
    await this.#orm.UserConsent.createAll(
      admins.flatMap((admin) =>
        CONSENT_TYPES.map((type) => ({
          userId: admin.id,
          type,
          version: TERMS_VERSION,
          agreed: true,
          agreedAt: createdAt,
        })),
      ),
    );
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
    await this.#orm.UserNotificationSetting.createAll(
      users.map((user) => ({
        userId: user.id,
        isMessageEnabled: faker.datatype.boolean({ probability: 0.9 }),
        isAiEnabled: faker.datatype.boolean({ probability: 0.8 }),
        isVoteDeadlineEnabled: faker.datatype.boolean({ probability: 0.8 }),
      })),
    );
    await this.#createTokens(users);
    return users;
  }

  // 한 사람이 기기를 1~2대 쓴다. 토큰은 모두 가짜라 로그인이나 푸시에는 쓸 수 없다.
  async #createTokens(users: User[]) {
    const devices = users.flatMap((user) =>
      faker.helpers.multiple(() => ({ userId: user.id }), { count: { min: 1, max: 2 } }),
    );
    await this.#orm.DeviceToken.createAll(
      devices.map(({ userId }) => ({
        userId,
        token: `seed-${faker.string.alphanumeric(32)}`,
        platform: faker.helpers.arrayElement(['android', 'ios']),
      })),
    );
    await this.#orm.RefreshToken.createAll(
      devices.map(({ userId }) => {
        const createdAt = this.#ago(faker.number.int({ min: 1, max: 40 }) * DAY_MS);
        return {
          userId,
          tokenHash: faker.string.hexadecimal({ length: 64, casing: 'lower', prefix: '' }),
          createdAt,
          // 만든 지 30일이 지난 것은 만료된 토큰이 된다
          expiresAt: new Date(createdAt.getTime() + 30 * DAY_MS),
          // 로그아웃한 기기
          revokedAt: faker.datatype.boolean({ probability: 0.2 }) ? this.#ago(HOUR_MS) : null,
        };
      }),
    );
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
      closeReason: isClosed ? 'deadline' : null,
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
      reason: 'spam',
      reportedUserId: withdrawn.id,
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

    // 대화가 시작되기 전에 투표 1~3개를 넣고, 절반쯤은 확정 카드도 넣는다
    const voteCount = faker.number.int({ min: 1, max: 3 });
    const templates = faker.helpers.arrayElements(VOTE_TEMPLATES, voteCount);
    for (const [index, template] of templates.entries()) {
      const createdAt = new Date(startedAt - (templates.length - index) * HOUR_MS);
      await this.#seedRandomVote(room.id, members, template, createdAt);
    }
    if (faker.datatype.boolean()) {
      await this.#seedRandomConfirmation(room.id, members, new Date(startedAt - 30 * MINUTE_MS));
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

    for (const [index, message] of messages.entries()) {
      const { sender } = lines[index]!;
      if (sender) {
        const others = members.filter((member) => member.id !== sender.id);
        this.#reportables.push({ message, sender, others });
      }
    }

    const last = messages.at(-1)!;
    const unreadCount = faker.helpers.arrayElement([0, 0, 0, 1, 2, 4]);
    await this.#finishRoom(room, members, last, {
      lastReadId: messages.at(-1 - unreadCount)!.id,
      isMuted: faker.datatype.boolean({ probability: 0.2 }),
    });
    await this.#seedRandomAi(room, members, last);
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

  async #seedRandomVote(
    roomId: number,
    members: User[],
    template: (typeof VOTE_TEMPLATES)[number],
    createdAt: Date,
  ) {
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
      ...faker.helpers.arrayElement([
        { source: 'manual' as const },
        { source: 'ai' as const, reason: '의견이 갈려서 만든 투표' },
      ]),
      createdAt,
      // 셋 중 하나는 아직 진행 중
      deadlineAt: faker.datatype.boolean({ probability: 1 / 3 })
        ? this.#later(faker.number.int({ min: 1, max: 5 }) * DAY_MS)
        : new Date(createdAt.getTime() + DAY_MS),
      options,
    });
  }

  // 확정한 내용과 채팅방에 보이는 확정 카드
  async #seedRandomConfirmation(roomId: number, members: User[], confirmedAt: Date) {
    const confirmer = faker.helpers.arrayElement(members);
    const dateStatus = faker.helpers.arrayElement(['fixed', 'undecided', 'none'] as const);
    const startsIn = faker.number.int({ min: 1, max: 30 });
    const lastsFor = faker.number.int({ min: 0, max: 2 });
    const confirmation = await this.#orm.Confirmation.create({
      roomId,
      confirmedBy: confirmer.id,
      lines: faker.helpers.arrayElement(CONFIRMATION_LINES),
      dateStatus,
      startDate: dateStatus === 'fixed' ? this.#dateAfter(startsIn) : null,
      endDate: dateStatus === 'fixed' ? this.#dateAfter(startsIn + lastsFor) : null,
      summaryVersion: 1,
      confirmedAt,
    });
    await this.#orm.Message.create({
      roomId,
      senderType: 'user',
      senderId: confirmer.id,
      type: 'confirm',
      payload: { confirmationId: confirmation.id },
      createdAt: confirmedAt,
    });
  }

  // 정리본 · 나만 보는 AI 대화 · AI 사용 기록
  async #seedRandomAi(room: Room, members: User[], last: { id: number; createdAt: Date }) {
    const status = faker.helpers.weightedArrayElement([
      { weight: 8, value: 'idle' as const },
      { weight: 1, value: 'analyzing' as const },
      { weight: 1, value: 'failed' as const },
    ]);
    await this.#orm.RoomSummary.create({
      roomId: room.id,
      version: faker.number.int({ min: 1, max: 5 }),
      lastMessageId: last.id,
      status,
      failedCode: status === 'failed' ? 'AI_TIMEOUT' : null,
      analyzedAt: last.createdAt,
      data: faker.helpers.arrayElement(SUMMARY_TEMPLATES),
    });

    // 재영과 다른 멤버 한 명이 AI 와 1:1 로 이야기했다
    const chatters = [members[0]!, faker.helpers.arrayElement(members.slice(1))];
    const chats = chatters.flatMap((user) => {
      const lines = faker.helpers.arrayElements(AI_CHATS, { min: 1, max: 2 }).flat();
      return lines.map((line, index) => ({
        ...line,
        roomId: room.id,
        userId: user.id,
        createdAt: new Date(last.createdAt.getTime() + (index + 1) * MINUTE_MS),
      }));
    });
    await this.#orm.AiMessage.createAll(chats);

    // 사용자가 말할 때마다 chat 한 번, 자동 분석(analyze)은 2~5번
    const analyzeCount = faker.number.int({ min: 2, max: 5 });
    const calls = [
      ...chats
        .filter((chat) => chat.role === 'user')
        .map(({ userId, createdAt }) => ({ kind: 'chat', userId, createdAt })),
      ...faker.helpers.multiple(
        (_, index) => ({
          kind: 'analyze',
          userId: null,
          createdAt: new Date(last.createdAt.getTime() - index * 10 * MINUTE_MS),
        }),
        { count: analyzeCount },
      ),
    ];
    await this.#orm.AiUsageLog.createAll(
      calls.map((call) => {
        const isFailed = faker.datatype.boolean({ probability: 0.1 });
        return {
          ...call,
          roomId: room.id,
          model: 'seed-model',
          inputTokens: isFailed ? 0 : faker.number.int({ min: 300, max: 3000 }),
          outputTokens: isFailed ? 0 : faker.number.int({ min: 50, max: 600 }),
          status: isFailed ? ('failed' as const) : ('success' as const),
        };
      }),
    );
  }

  // 메시지 · 사람 · AI 답변을 같은 수만큼 신고한다. 셋 중 하나꼴로 이미 확인했다.
  async #seedRandomReports() {
    const aiMessages = await this.#orm.AiMessage.where({ role: 'ai', type: 'text' })
      .orderBy((message) => message.id.asc())
      .all();
    const countPerType = REPORT_COUNT / 3;

    const reports = [
      ...faker.helpers
        .arrayElements(this.#reportables, countPerType)
        .map(({ message, sender, others }) => ({
          reporterId: faker.helpers.arrayElement(others).id,
          roomId: message.roomId,
          targetType: 'message' as const,
          targetId: message.id,
          reportedUserId: sender.id,
          content: message.content,
          writtenAt: message.createdAt,
        })),
      // 같은 사람을 두 번 신고하지 않게 신고당하는 사람을 겹치지 않게 고른다
      ...faker.helpers
        .arrayElements(
          [...new Map(this.#reportables.map((item) => [item.sender.id, item])).values()],
          countPerType,
        )
        .map(({ message, sender, others }) => ({
          reporterId: faker.helpers.arrayElement(others).id,
          roomId: message.roomId,
          targetType: 'user' as const,
          targetId: sender.id,
          reportedUserId: sender.id,
          content: message.content,
          writtenAt: message.createdAt,
        })),
      // AI 답변은 본인만 볼 수 있어서 본인이 신고한다
      ...faker.helpers.arrayElements(aiMessages, countPerType).map((message) => ({
        reporterId: message.userId,
        roomId: message.roomId,
        targetType: 'ai_message' as const,
        targetId: message.id,
        reportedUserId: null,
        content: message.content,
        writtenAt: message.createdAt,
      })),
    ];
    await this.#orm.Report.createAll(
      reports.map(({ content, writtenAt, ...report }) => {
        // 메시지가 쓰인 뒤에 신고하고, 신고한 뒤에 확인한다
        const createdAt = this.#between(writtenAt);
        const isReviewed = faker.datatype.boolean({ probability: 1 / 3 });
        return {
          ...report,
          snapshot: { target: { id: report.targetId, content }, before: [], after: [] },
          reason: faker.helpers.arrayElement([
            'abuse',
            'spam',
            'harassment',
            'sexual',
            'other',
          ] as const),
          status: isReviewed ? ('reviewed' as const) : ('open' as const),
          createdAt,
          reviewedAt: isReviewed ? this.#between(createdAt) : null,
        };
      }),
    );
  }
}

// 주소의 ?host= 나 환경변수 PGHOST 로 다른 DB 에 연결될 수 있다.
// 그래서 주소를 직접 읽지 않고, 실제 연결에 쓰는 pg 가 해석한 값을 확인한다. (여기서는 연결하지 않는다)
const { host } = new Client({ connectionString: env.databaseUrl });
if (!LOCAL_HOSTS.includes(host)) {
  throw new Error(`시드는 로컬 DB 에만 넣을 수 있습니다. (지금 DB 주소: ${host})`);
}

// DB 를 비우기 전에 확인한다
if (hasEmailAdmin && !isValidPassword(ADMIN_PASSWORD)) {
  throw new Error(`ADMIN_PASSWORD: ${PASSWORD_RULE_MESSAGE}`);
}

faker.seed(FAKER_SEED);
const db = createDb({ env });
try {
  await db.transaction((tx) => new Seeder(tx.orm.public).run());
  console.log('[seed] 데이터를 지우고 시드를 다시 넣었습니다.');
  if (!hasEmailAdmin) {
    console.log(
      '[seed] env 에 ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME 이 없어서 이메일 관리자는 만들지 않았습니다.',
    );
  }
} finally {
  await db.close();
}
