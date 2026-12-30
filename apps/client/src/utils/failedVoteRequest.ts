import type { CreateVoteRequest } from '@sumo-ai/shared';

// 투표 만들기에서 답을 못 받은 요청의 번호를 화면 밖에 잠깐 기억한다.
// 서버는 이미 저장했을 수 있어서, 화면을 나갔다 와서 같은 내용으로 다시 만들면 같은 번호를 보내야 투표가 하나만 생긴다.

// 이 시간이 지나면 같은 내용이어도 새 투표로 본다. (예: 내일 또 만드는 "점심 메뉴")
const KEEP_MS = 10 * 60 * 1000;

let failedRequest: { key: string; clientMessageId: string; failedAt: number } | null = null;

// 같은 사람이 같은 방에 같은 내용으로 만드는지 비교하는 값.
// 마감은 화면에 다시 들어오면 달라질 수 있어서 뺀다.
export function toVoteRequestKey(
  userId: string,
  roomId: string,
  body: Omit<CreateVoteRequest, 'clientMessageId'>,
): string {
  const titles = body.options.map((option) => option.title);
  return JSON.stringify([
    userId,
    roomId,
    body.topic,
    titles,
    body.isMultipleChoice,
    body.itemKey ?? null,
  ]);
}

export function rememberFailedVoteRequest(key: string, clientMessageId: string, now = Date.now()) {
  failedRequest = { key, clientMessageId, failedAt: now };
}

export function findFailedVoteMessageId(key: string, now = Date.now()): string | null {
  return failedRequest?.key === key && now - failedRequest.failedAt < KEEP_MS
    ? failedRequest.clientMessageId
    : null;
}

export function forgetFailedVoteRequest() {
  failedRequest = null;
}
