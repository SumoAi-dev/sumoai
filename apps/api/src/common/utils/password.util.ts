import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify<string, Buffer, number, Buffer>(scrypt);
const KEY_BYTES = 32;
const SALT_BYTES = 16;

// 비밀번호 원문 대신 저장하는 값. '솔트:해시' 이고 둘 다 base64url 이다.
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const hash = await scryptAsync(password, salt, KEY_BYTES);
  return `${salt.toString('base64url')}:${hash.toString('base64url')}`;
}

// 계정이 없어도(null) 같은 계산을 한다. 응답 시간으로 가입된 이메일을 알아낼 수 없게 한다.
export async function verifyPassword(
  passwordHash: string | null,
  password: string,
): Promise<boolean> {
  const [salt = '', hash = ''] = passwordHash?.split(':') ?? [];
  const expected = Buffer.from(hash, 'base64url');
  const actual = await scryptAsync(password, Buffer.from(salt, 'base64url'), KEY_BYTES);
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}
