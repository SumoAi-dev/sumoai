// 임시: ERD 가 정해지기 전까지 메모리에 저장한다. 서버를 다시 켜면 사라진다 (모두 다시 로그인).
// ERD 가 나오면 이 파일만 Prisma(db) 를 쓰도록 바꾼다. 메서드 이름 · 모양은 그대로 둔다.
// DB 에 꼭 필요한 것: tokenHash 는 중복 불가(unique), userId 는 User 를 가리킴
export type RefreshTokenRecord = {
  userId: string;
  // 원본 토큰은 저장하지 않는다. sha256 해시만 저장한다.
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
};

export type CreateRefreshTokenInput = Pick<
  RefreshTokenRecord,
  'userId' | 'tokenHash' | 'expiresAt'
>;

export class RefreshTokenRepository {
  private readonly recordsByHash = new Map<string, RefreshTokenRecord>();

  async create(input: CreateRefreshTokenInput): Promise<RefreshTokenRecord> {
    const record: RefreshTokenRecord = { ...input, createdAt: new Date() };
    this.recordsByHash.set(record.tokenHash, record);
    return record;
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return this.recordsByHash.get(tokenHash) ?? null;
  }

  // 없는 값을 지워도 에러를 내지 않는다 (로그아웃을 두 번 눌러도 괜찮게).
  async deleteByTokenHash(tokenHash: string): Promise<void> {
    this.recordsByHash.delete(tokenHash);
  }
}
