import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, NetworkError, setAccessTokenRefresher } from '@/lib/api';
import { server } from '@/test/server';
import { TokenStore, type SessionTokens } from './tokenStore';

const FIRST: SessionTokens = { accessToken: 'access-1', refreshToken: 'refresh-1' };
const SECOND: SessionTokens = { accessToken: 'access-2', refreshToken: 'refresh-2' };
const OTHER_USER: SessionTokens = { accessToken: 'other-1', refreshToken: 'other-refresh-1' };

function setup() {
  const requestTokens = vi.fn<(refreshToken: string) => Promise<SessionTokens>>();
  const listener = {
    onRefreshed: vi.fn<(tokens: SessionTokens) => void>(),
    onExpired: vi.fn<() => void>(),
  };
  const store = new TokenStore(requestTokens);
  store.setListener(listener);
  store.start(FIRST);
  return { store, requestTokens, listener };
}

describe('TokenStore', () => {
  it('여럿이 동시에 갱신해도 리프레시 토큰은 한 번만 쓴다', async () => {
    const { store, requestTokens, listener } = setup();
    requestTokens.mockResolvedValue(SECOND);

    const results = await Promise.all([
      store.refresh('access-1'),
      store.refresh('access-1'),
      store.refresh('access-1'),
    ]);

    expect(results).toEqual(['access-2', 'access-2', 'access-2']);
    expect(requestTokens).toHaveBeenCalledExactlyOnceWith('refresh-1');
    expect(listener.onRefreshed).toHaveBeenCalledExactlyOnceWith(SECOND);
  });

  it('이미 갱신한 뒤에 옛 토큰으로 부르면 새로 받지 않고 지금 토큰을 준다', async () => {
    const { store, requestTokens } = setup();
    requestTokens.mockResolvedValue(SECOND);
    await store.refresh('access-1');

    await expect(store.refresh('access-1')).resolves.toBe('access-2');
    expect(requestTokens).toHaveBeenCalledTimes(1);
  });

  it('리프레시 토큰이 거부되면 만료를 알리고 null', async () => {
    const { store, requestTokens, listener } = setup();
    requestTokens.mockRejectedValue(new ApiError(401, 'REFRESH_TOKEN_INVALID', ''));

    await expect(store.refresh('access-1')).resolves.toBeNull();
    expect(listener.onExpired).toHaveBeenCalledTimes(1);
    expect(store.getAccessToken()).toBeNull();
  });

  it('인터넷이 끊겨 실패하면 로그인을 유지하고 다음에 다시 할 수 있다', async () => {
    const { store, requestTokens, listener } = setup();
    requestTokens.mockRejectedValueOnce(new NetworkError('')).mockResolvedValueOnce(SECOND);

    await expect(store.refresh('access-1')).rejects.toBeInstanceOf(NetworkError);
    expect(listener.onExpired).not.toHaveBeenCalled();
    await expect(store.refresh('access-1')).resolves.toBe('access-2');
  });

  it('기다리는 사이 다른 사람으로 바뀌면 늦은 결과를 버리고, 옛 토큰에 새 사람의 토큰을 주지 않는다', async () => {
    const { store, requestTokens, listener } = setup();
    requestTokens.mockResolvedValue(SECOND);

    const refreshing = store.refresh('access-1');
    store.start(OTHER_USER);

    await expect(refreshing).resolves.toBeNull();
    await expect(store.refresh('access-1')).resolves.toBeNull();
    expect(store.getAccessToken()).toBe('other-1');
    expect(listener.onRefreshed).not.toHaveBeenCalled();
  });

  it('로그아웃은 진행 중인 갱신을 기다려 새 리프레시 토큰을 쓴다', async () => {
    const { store, requestTokens } = setup();
    requestTokens.mockResolvedValue(SECOND);
    const revokeToken = vi.fn<(refreshToken: string) => Promise<void>>().mockResolvedValue();
    void store.refresh('access-1');

    await store.signOut(revokeToken);

    expect(revokeToken).toHaveBeenCalledExactlyOnceWith('refresh-2');
    expect(store.getAccessToken()).toBeNull();
  });

  it('로그아웃하는 동안 온 갱신은 기다렸다가, 로그아웃되면 보내지 않는다', async () => {
    const { store, requestTokens, listener } = setup();
    const logout = Promise.withResolvers<void>();

    const signingOut = store.signOut(() => logout.promise);
    const refreshing = store.refresh('access-1');
    logout.resolve();

    await signingOut;
    await expect(refreshing).resolves.toBeNull();
    expect(requestTokens).not.toHaveBeenCalled();
    expect(listener.onExpired).not.toHaveBeenCalled();
  });

  it('인터넷이 끊겨 로그아웃하지 못하면, 기다리던 갱신을 한 번만 이어서 한다', async () => {
    const { store, requestTokens } = setup();
    requestTokens.mockResolvedValue(SECOND);
    const logout = Promise.withResolvers<void>();

    const signingOut = store.signOut(() => logout.promise);
    const refreshing = Promise.all([store.refresh('access-1'), store.refresh('access-1')]);
    logout.reject(new NetworkError(''));

    await expect(signingOut).rejects.toBeInstanceOf(NetworkError);
    await expect(refreshing).resolves.toEqual(['access-2', 'access-2']);
    expect(requestTokens).toHaveBeenCalledExactlyOnceWith('refresh-1');
  });

  it('서버가 로그아웃에 오류로 답하면 로그인을 끝내고, 기다리던 갱신도 보내지 않는다', async () => {
    const { store, requestTokens } = setup();
    const logout = Promise.withResolvers<void>();

    const signingOut = store.signOut(() => logout.promise);
    const refreshing = store.refresh('access-1');
    logout.reject(new ApiError(500, null, ''));

    await expect(signingOut).rejects.toBeInstanceOf(ApiError);
    await expect(refreshing).resolves.toBeNull();
    expect(requestTokens).not.toHaveBeenCalled();
    expect(store.getAccessToken()).toBeNull();
  });

  it('로그아웃을 기다리는 사이 다른 사람이 로그인하면 그 로그인은 지우지 않는다', async () => {
    const { store } = setup();
    const logout = Promise.withResolvers<void>();

    const signingOut = store.signOut(() => logout.promise);
    store.start(OTHER_USER);
    logout.resolve();
    await signingOut;

    expect(store.getAccessToken()).toBe('other-1');
  });

  it('폐기 응답을 기다리는 사이 다른 사람이 로그인해도 그 로그인은 지우지 않는다', async () => {
    const { store } = setup();
    const started = Promise.withResolvers<void>();
    const logout = Promise.withResolvers<void>();

    const signingOut = store.signOut(() => {
      started.resolve();
      return logout.promise;
    });
    await started.promise;
    store.start(OTHER_USER);
    logout.resolve();
    await signingOut;

    expect(store.getAccessToken()).toBe('other-1');
  });
});

describe('apiRequest 의 토큰 갱신', () => {
  const API_URL = 'http://localhost:4000';
  const requestTokens = vi.fn<(refreshToken: string) => Promise<SessionTokens>>();

  beforeEach(() => {
    const store = new TokenStore(requestTokens.mockReset());
    store.start(FIRST);
    setAccessTokenRefresher((staleToken) => store.refresh(staleToken));
    server.use(
      http.get(`${API_URL}/x`, ({ request }) =>
        request.headers.get('Authorization') === 'Bearer access-2'
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json({ error: { code: 'AUTH_REQUIRED', message: '' } }, { status: 401 }),
      ),
    );
  });
  afterEach(() => setAccessTokenRefresher(null));

  it('401 이면 새 토큰으로 한 번 다시 보낸다', async () => {
    requestTokens.mockResolvedValue(SECOND);

    await expect(apiRequest('/x', { accessToken: 'access-1' })).resolves.toEqual({ ok: true });
  });

  it('새 토큰도 거부되면 계속 되풀이하지 않는다', async () => {
    requestTokens.mockResolvedValue({ accessToken: 'bad', refreshToken: 'refresh-2' });

    await expect(apiRequest('/x', { accessToken: 'access-1' })).rejects.toMatchObject({
      status: 401,
    });
    expect(requestTokens).toHaveBeenCalledTimes(1);
  });
});
