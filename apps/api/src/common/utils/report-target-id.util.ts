import { createHash } from 'node:crypto';

// 앱 메시지 id 는 'm1' 처럼 문자열이라 reports.target_id(숫자)에 그대로 넣을 수 없다.
// 같은 방 · 같은 메시지는 항상 같은 숫자가 되게 접는다. 채팅이 DB 에 쌓이면 실제 메시지 id 를 쓴다.
// SHA-256 앞 52비트라 짧고 비슷한 id 끼리도 겹치지 않고, JS 숫자로도 정확히 담긴다.
export function reportTargetId(
  targetType: string,
  roomTitle: string,
  clientTargetId: string,
): number {
  const key = JSON.stringify([targetType, roomTitle, clientTargetId]);
  return parseInt(createHash('sha256').update(key).digest('hex').slice(0, 13), 16);
}
