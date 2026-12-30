import type { CreateVoteRequest } from '@sumo-ai/shared';

// 투표 만들기에서 아직 성공했다는 답을 못 받은 요청의 번호를 화면 밖에 잠깐 기억한다.
// 답을 기다리는 중이거나 답이 끊겨도 서버는 이미 저장했을 수 있어서, 화면을 나갔다 와서 같은 내용으로 다시 만들면 같은 번호를 보내야 투표가 하나만 생긴다.

// 이 시간이 지나면 같은 내용이어도 새 투표로 본다. (예: 내일 또 만드는 "점심 메뉴")
const KEEP_MS = 10 * 60 * 1000;

// 요청 내용(key)마다 따로 기억한다. 다른 투표를 만들어도 앞의 기억이 지워지지 않는다.
const requests = new Map<string, { clientMessageId: string; sentAt: number }>();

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

// 보내기 전에 부른다
export function rememberVoteRequest(key: string, clientMessageId: string, now = Date.now()) {
  requests.set(key, { clientMessageId, sentAt: now });
}

export function findVoteMessageId(key: string, now = Date.now()): string | null {
  const request = requests.get(key);
  return request && now - request.sentAt < KEEP_MS ? request.clientMessageId : null;
}

// 이 번호의 결과를 알게 됐을 때 부른다. 내용을 고쳐 같은 번호로 다시 보냈을 수 있어서 번호로 찾아 모두 지운다.
export function forgetVoteRequest(clientMessageId: string) {
  for (const [key, request] of requests) {
    if (request.clientMessageId === clientMessageId) {
      requests.delete(key);
    }
  }
}
