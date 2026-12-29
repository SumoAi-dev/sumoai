import type { ChatMessage } from '@sumo-ai/shared';

// 조회 API 로 받은 메시지와 소켓으로 받은 메시지를 합친다. 최신이 맨 앞이다.
// 같은 메시지가 양쪽에 있을 수 있어서 id 로 한 번만 남긴다. id 는 나중에 저장된 것일수록 크다.
export function mergeMessages(fetched: ChatMessage[], live: ChatMessage[]): ChatMessage[] {
  // 연결이 끊긴 사이 메시지가 많이 쌓이면, 다시 조회한 범위가 전에 소켓으로 받은 메시지까지 닿지 않는다.
  // 그대로 붙이면 중간이 빠진 채 이어져 보이므로, 조회한 범위보다 오래된 것은 뺀다.
  // 뺀 메시지는 위로 올려 지난 메시지를 받을 때 순서대로 다시 나온다.
  const oldestFetchedId = Math.min(...fetched.map((message) => Number(message.id)));
  const connected =
    fetched.length > 0 ? live.filter((message) => Number(message.id) >= oldestFetchedId) : live;
  const messageById = new Map([...fetched, ...connected].map((message) => [message.id, message]));
  // 폰의 JavaScript 엔진(Hermes)에는 toSorted 가 없다. 새로 만든 배열이라 sort 로 바꿔도 된다.
  // oxlint-disable-next-line unicorn/no-array-sort
  return [...messageById.values()].sort((a, b) => Number(b.id) - Number(a.id));
}
