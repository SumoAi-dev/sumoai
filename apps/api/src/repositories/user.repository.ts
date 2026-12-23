import { randomUUID } from 'node:crypto';

// 임시: ERD 가 정해지기 전까지 메모리에 저장한다. 서버를 다시 켜면 사라진다.
// ERD 가 나오면 이 파일만 Prisma(db) 를 쓰도록 바꾼다. 메서드 이름 · 모양은 그대로 둔다.
// DB 에 꼭 필요한 것: googleSub 는 중복 불가(unique)
export type User = {
  id: string;
  googleSub: string;
  email: string;
  nickname: string;
  photoUrl: string | null;
  hasAgreedTerms: boolean;
  createdAt: Date;
};

export type CreateUserInput = Pick<User, 'googleSub' | 'email' | 'nickname' | 'photoUrl'>;

export class UserRepository {
  private readonly usersById = new Map<string, User>();

  async findById(id: string): Promise<User | null> {
    return this.usersById.get(id) ?? null;
  }

  async findByGoogleSub(googleSub: string): Promise<User | null> {
    for (const user of this.usersById.values()) {
      if (user.googleSub === googleSub) {
        return user;
      }
    }
    return null;
  }

  async create(input: CreateUserInput): Promise<User> {
    const user: User = {
      id: randomUUID(),
      ...input,
      hasAgreedTerms: false,
      createdAt: new Date(),
    };
    this.usersById.set(user.id, user);
    return user;
  }
}
