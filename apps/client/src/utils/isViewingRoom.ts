// 라우터가 알려 주는 화면 상태에서 필요한 부분만
type ScreenState = {
  index?: number;
  routes: readonly { name: string; params?: object; state?: ScreenState }[];
};

// 지금 맨 위에 보이는 화면이 roomId 채팅방이거나 그 방의 정보 패널인지.
export function isViewingRoom(rootState: ScreenState | undefined, roomId: string): boolean {
  let state = rootState;
  while (state) {
    const route = state.routes[state.index ?? 0];
    if (route?.name === 'rooms/[id]') {
      return route.params !== undefined && 'id' in route.params && route.params.id === roomId;
    }
    state = route?.state;
  }
  return false;
}
