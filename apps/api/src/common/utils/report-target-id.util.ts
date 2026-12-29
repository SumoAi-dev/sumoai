import { createHash } from 'node:crypto';

// AI 창의 답변은 서버에 저장되지 않아 숫자 id 가 없다. 방과 앱의 말풍선 id 로 reports.target_id 에 넣을 숫자를 만든다.
// SHA-256 앞 52비트라 짧고 비슷한 id 끼리도 겹치지 않고, JS 숫자로도 정확히 담긴다.
export function aiReportTargetId(roomId: number, clientTargetId: string): number {
  const key = JSON.stringify([roomId, clientTargetId]);
  return parseInt(createHash('sha256').update(key).digest('hex').slice(0, 13), 16);
}
