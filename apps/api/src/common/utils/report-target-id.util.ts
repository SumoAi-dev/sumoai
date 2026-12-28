// 앱 메시지 id 는 'm1' 처럼 문자열이라 reports.target_id(숫자)에 그대로 넣을 수 없다.
// 같은 방 · 같은 메시지는 항상 같은 숫자가 되게 접는다. 채팅이 DB 에 쌓이면 실제 메시지 id 를 쓴다.
// ponytail: 32비트 해시라 아주 많은 메시지에서는 서로 다른 글이 같은 숫자가 될 수 있다.
export function reportTargetId(
  targetType: string,
  roomTitle: string,
  clientTargetId: string,
): number {
  const key = `${targetType}:${roomTitle}:${clientTargetId}`;
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  }
  return hash === 0 ? 1 : hash;
}
