import type { DbQuery } from '#providers';

// users 테이블의 한 줄. 서비스는 이 모양만 안다. DB 칸 이름이 바뀌면 아래 toUser 만 고친다.
export type User = {
  id: number;
  provider: string;
  // 탈퇴하면 비운다 (같은 구글 계정으로 다시 가입할 수 있게)
  providerUserId: string | null;
  // 탈퇴하면 비운다
  nickname: string | null;
  email: string | null;
  profileImageUrl: string | null;
  // 탈퇴하면 시각이 찍힌다
  deletedAt: Date | null;
  // 관리자가 일시 정지하면 시각이 찍힌다
  suspendedAt: Date | null;
};

export type CreateUserInput = Pick<
  User,
  'provider' | 'providerUserId' | 'nickname' | 'email' | 'profileImageUrl'
> & { passwordHash?: string };

type Deps = { db: DbQuery };

function toUser(row: User): User {
  return {
    id: row.id,
    provider: row.provider,
    providerUserId: row.providerUserId,
    nickname: row.nickname,
    email: row.email,
    profileImageUrl: row.profileImageUrl,
    deletedAt: row.deletedAt,
    suspendedAt: row.suspendedAt,
  };
}

export class UserRepository {
  private readonly db: DbQuery;

  constructor({ db }: Deps) {
    this.db = db;
  }

  async findById(id: number): Promise<User | null> {
    const row = await this.db.orm.public.User.where({ id }).first();
    return row ? toUser(row) : null;
  }

  async findByIds(ids: readonly number[]): Promise<User[]> {
    if (ids.length === 0) {
      return [];
    }
    const rows = await this.db.orm.public.User.where((user) => user.id.in([...ids])).all();
    return rows.map(toUser);
  }

  // 트랜잭션 안에서만 쓴다. 탈퇴하지 않은 사용자의 줄을 잠그고 돌려준다 (없거나 탈퇴했으면 null).
  // 같은 사용자의 토큰 발급 · 갱신 · 도난 감지 · 탈퇴 · 약관 동의가 동시에 와도 하나씩 차례로 처리된다.
  // 다른 테이블이 이 사용자를 가리키는 줄을 넣는 것(외래키 확인)은 막지 않도록 FOR NO KEY UPDATE 를 쓴다.
  async lockActive(id: number): Promise<User | null> {
    const row = await this.db.orm.public.User.where({ id })
      .where((user) => user.deletedAt.isNull())
      .forNoKeyUpdate()
      .first();
    return row ? toUser(row) : null;
  }

  // 개발용 로그인 목록: 탈퇴하지 않은 시드 사용자(providerUserId 가 prefix 로 시작)를 id 순으로 limit 명.
  // DB 에서 먼저 거른 뒤 자르므로, 앞쪽에 진짜 계정이 아무리 많아도 시드 사용자를 놓치지 않는다.
  async findActiveSeedUsers(prefix: string, limit: number): Promise<User[]> {
    const rows = await this.db.orm.public.User.where((user) => user.deletedAt.isNull())
      .where((user) => user.providerUserId.like(`${prefix}%`))
      .orderBy((user) => user.id.asc())
      .limit(limit)
      .all();
    return rows.map(toUser);
  }

  // 탈퇴하지 않은 사용자만 찾는다
  async findByProvider(provider: string, providerUserId: string): Promise<User | null> {
    const row = await this.db.orm.public.User.where({ provider, providerUserId })
      .where((user) => user.deletedAt.isNull())
      .first();
    return row ? toUser(row) : null;
  }

  // 비밀번호 해시는 User 에 넣지 않고 로그인할 때만 따로 읽는다. 다른 곳으로 새지 않게 한다.
  async findPasswordHash(id: number): Promise<string | null> {
    const row = await this.db.orm.public.User.where({ id }).first();
    return row?.passwordHash ?? null;
  }

  async create(input: CreateUserInput): Promise<User> {
    const row = await this.db.orm.public.User.create(input);
    return toUser(row);
  }

  // 탈퇴하지 않은 사용자만 바꾼다. 탈퇴와 겹쳐도 지운 닉네임이 되살아나지 않는다 (없으면 null).
  async updateNickname(id: number, nickname: string): Promise<User | null> {
    const row = await this.db.orm.public.User.where({ id })
      .where((user) => user.deletedAt.isNull())
      .update({ nickname });
    return row ? toUser(row) : null;
  }

  // 탈퇴: 줄은 남기고(메시지 · 투표가 이 사용자를 가리키므로) 개인정보만 비운다. (ERD: users.deleted_at)
  // providerUserId 를 비우면 같은 구글 계정으로 다시 가입할 수 있다.
  // (provider, providerUserId) 는 중복 불가지만, 비운 값(NULL)끼리는 겹쳐도 된다.
  async anonymize(id: number, now = new Date()): Promise<void> {
    await this.db.orm.public.User.where({ id }).update({
      providerUserId: null,
      nickname: null,
      email: null,
      passwordHash: null,
      profileImageUrl: null,
      deletedAt: now,
    });
  }

  // 일시 정지. 이미 탈퇴한 사람은 바꾸지 않는다.
  async suspend(id: number, now = new Date()): Promise<User | null> {
    const row = await this.db.orm.public.User.where({ id })
      .where((user) => user.deletedAt.isNull())
      .update({ suspendedAt: now });
    return row ? toUser(row) : null;
  }
}
