import type { ChatMessage } from '@sumo-ai/shared';

// 조회 API 로 받은 메시지와 소켓으로 받은 메시지를 합친다. 최신이 맨 앞이다.
// 같은 메시지가 양쪽에 있을 수 있어서 id 로 한 번만 남긴다. id 는 나중에 저장된 것일수록 크다.
export function mergeMessages(...lists: ChatMessage[][]): ChatMessage[] {
  const messageById = new Map(lists.flat().map((message) => [message.id, message]));
  // 폰의 JavaScript 엔진(Hermes)에는 toSorted 가 없다. 새로 만든 배열이라 sort 로 바꿔도 된다.
  // oxlint-disable-next-line unicorn/no-array-sort
  return [...messageById.values()].sort((a, b) => Number(b.id) - Number(a.id));
}
