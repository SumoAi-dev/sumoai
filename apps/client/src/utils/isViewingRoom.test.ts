import { describe, expect, it } from 'vitest';
import { isViewingRoom } from './isViewingRoom';

const LIST = { name: 'rooms/index' };
const createRoomRoute = (id: string) => ({
  name: 'rooms/[id]',
  params: { id },
  state: { index: 1, routes: [{ name: 'index' }, { name: 'info' }] },
});
// 마지막 화면이 맨 위에 보인다
const createRootState = (...routes: { name: string; params?: object }[]) => ({
  index: 0,
  routes: [{ name: '__root', state: { index: routes.length - 1, routes } }],
});

describe('isViewingRoom', () => {
  it('그 방을 보고 있으면 true', () => {
    expect(isViewingRoom(createRootState(LIST, createRoomRoute('1')), '1')).toBe(true);
  });

  it.each([
    ['목록', createRootState(LIST)],
    ['다른 방', createRootState(LIST, createRoomRoute('2'))],
    ['그 방 위에 연 다른 화면', createRootState(createRoomRoute('1'), { name: 'vote/create' })],
  ])('%s을 보고 있으면 false', (_name, state) => {
    expect(isViewingRoom(state, '1')).toBe(false);
  });
});
