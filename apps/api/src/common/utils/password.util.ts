import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

// 비밀번호를 되돌릴 수 없는 값(해시)으로 바꾸고 비교한다. 원문은 저장하지도 로그에 남기지도 않는다.
// argon2id 는 일부러 메모리와 시간을 많이 쓰는 방식이라, DB 가 새어 나가도 비밀번호를 대입해 보기 어렵다.
const argon2Async = promisify(argon2);

const ALGORITHM = 'argon2id';
// OWASP 권장값: 메모리 19MiB(KiB 단위), 2번 반복, 1줄 처리
const MEMORY_KIB = 19_456;
const PASSES = 2;
const PARALLELISM = 1;
const SALT_BYTES = 16;
const HASH_BYTES = 32;

function derive(password: string, salt: Buffer, memory: number, passes: number) {
  return argon2Async(ALGORITHM, {
    message: password.normalize('NFC'),
    nonce: salt,
    memory,
    passes,
    parallelism: PARALLELISM,
    tagLength: HASH_BYTES,
  });
}

// 저장 모양: argon2id$메모리$반복$소금$해시. 나중에 메모리 · 반복을 올려도 옛 비밀번호를 확인할 수 있게 같이 적는다.
// 소금(salt)은 사람마다 다른 무작위 값이라, 비밀번호가 같아도 저장되는 값이 다르다.
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const hash = await derive(password, salt, MEMORY_KIB, PASSES);
  return [ALGORITHM, MEMORY_KIB, PASSES, salt.toString('base64'), hash.toString('base64')].join(
    '$',
  );
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, memory, passes, salt, hash] = stored.split('$');
  if (algorithm !== ALGORITHM || !memory || !passes || !salt || !hash) {
    return false;
  }
  const expected = Buffer.from(hash, 'base64');
  const actual = await derive(
    password,
    Buffer.from(salt, 'base64'),
    Number(memory),
    Number(passes),
  );
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
