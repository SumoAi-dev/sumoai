import type { Db } from '#providers';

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
};

export type CreateUserInput = Pick<
  User,
  'provider' | 'providerUserId' | 'nickname' | 'email' | 'profileImageUrl'
>;

type Deps = { db: Db };

function toUser(row: User): User {
  return {
    id: row.id,
    provider: row.provider,
    providerUserId: row.providerUserId,
    nickname: row.nickname,
    email: row.email,
    profileImageUrl: row.profileImageUrl,
    deletedAt: row.deletedAt,
  };
}

export class UserRepository {
  private readonly db: Db;

  constructor({ db }: Deps) {
    this.db = db;
  }

  async findById(id: number): Promise<User | null> {
    const row = await this.db.orm.public.User.where({ id }).first();
    return row ? toUser(row) : null;
  }

  // 탈퇴하지 않은 사용자만 찾는다
  async findByProvider(provider: string, providerUserId: string): Promise<User | null> {
    const row = await this.db.orm.public.User.where({ provider, providerUserId })
      .where((user) => user.deletedAt.isNull())
      .first();
    return row ? toUser(row) : null;
  }

  async create(input: CreateUserInput): Promise<User> {
    const row = await this.db.orm.public.User.create(input);
    return toUser(row);
  }

  async updateNickname(id: number, nickname: string): Promise<User | null> {
    const row = await this.db.orm.public.User.where({ id }).update({ nickname });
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
      profileImageUrl: null,
      deletedAt: now,
    });
  }
}
