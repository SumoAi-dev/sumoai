// query key 는 여기서만 만든다. mutation 뒤에 invalidateQueries 할 때도 이 값을 쓴다.
export const queryKeys = {
  health: {
    all: () => ['health'] as const,
  },
  devUsers: {
    all: () => ['devUsers'] as const,
  },
  rooms: {
    lists: () => ['rooms', 'list'] as const,
    // 사람마다 방이 달라서 사용자 id 를 넣는다. 다른 계정으로 로그인하면 새로 받는다.
    list: (userId: string | null) => ['rooms', 'list', userId] as const,
    detail: (userId: string | null, roomId: string) => ['rooms', 'detail', userId, roomId] as const,
    messages: (userId: string | null, roomId: string) =>
      ['rooms', 'messages', userId, roomId] as const,
  },
  votes: {
    // 내 선택 · 수정 권한이 사람마다 달라서 사용자 id 도 넣는다. 다른 사람으로 로그인하면 새로 받는다.
    detail: (userId: string, voteId: string) => ['votes', userId, voteId] as const,
  },
  invites: {
    detail: (inviteCode: string) => ['invites', inviteCode] as const,
  },
};
