import type { Db } from '#providers';

// users 테이블의 한 줄. 서비스는 이 모양만 안다. DB 칸 이름이 바뀌면 아래 toUser 만 고친다.
export type User = {
  id: bigint;
  provider: string;
  providerUserId: string;
  nickname: string;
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

  async findById(id: bigint): Promise<User | null> {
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
}
