// query key 는 여기서만 만든다. mutation 뒤에 invalidateQueries 할 때도 이 값을 쓴다.
export const queryKeys = {
  health: {
    all: () => ['health'] as const,
  },
  devUsers: {
    all: () => ['devUsers'] as const,
  },
};
