import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, NetworkError, setAccessTokenRefresher } from '@/lib/api';
import { server } from '@/test/server';
import { TokenStore, type RefreshTokenStorage, type SessionTokens } from './tokenStore';

const FIRST: SessionTokens = { accessToken: 'access-1', refreshToken: 'refresh-1' };
const SECOND: SessionTokens = { accessToken: 'access-2', refreshToken: 'refresh-2' };
const OTHER_USER: SessionTokens = { accessToken: 'other-1', refreshToken: 'other-refresh-1' };

// 폰의 저장소 흉내. token 은 지금 저장된 값이다.
function createMemoryStorage(token: string | null = null) {
  const saved = { token };
  const storage: RefreshTokenStorage = {
    load: async () => saved.token,
    save: async (refreshToken) => {
      saved.token = refreshToken;
    },
    clear: async () => {
      saved.token = null;
    },
  };
  return { saved, storage };
}

// 순서대로 미뤄 둔 저장소 작업이 끝날 때까지 기다린다
const flushWrites = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup() {
  const requestTokens = vi.fn<(refreshToken: string) => Promise<SessionTokens>>();
  const listener = {
    onRefreshed: vi.fn<(tokens: SessionTokens) => void>(),
    onExpired: vi.fn<() => void>(),
  };
  const { saved, storage } = createMemoryStorage();
  const store = new TokenStore(requestTokens, storage);
  store.setListener(listener);
  store.start(FIRST);
  return { store, requestTokens, listener, saved };
}

// 앱을 새로 켠 상태: 메모리는 비어 있고 저장소에만 토큰이 있다
function setupRestart(token: string | null) {
  const requestTokens = vi.fn<(refreshToken: string) => Promise<SessionTokens>>();
  const { saved, storage } = createMemoryStorage(token);
  return { store: new TokenStore(requestTokens, storage), requestTokens, saved, storage };
}

describe('TokenStore 저장소', () => {
  it('로그인하면 저장하고, 갱신하면 새것으로 바꾸고, 로그아웃하면 지운다', async () => {
    const { store, requestTokens, saved } = setup();
    await flushWrites();
    expect(saved.token).toBe('refresh-1');

    requestTokens.mockResolvedValue(SECOND);
    await store.refresh('access-1');
    await flushWrites();
    expect(saved.token).toBe('refresh-2');

    await store.signOut(async () => {});
    await flushWrites();
    expect(saved.token).toBeNull();
  });

  it('리프레시 토큰이 거부되면 지우고, 인터넷이 끊겨 로그아웃하지 못하면 남긴다', async () => {
    const { store, requestTokens, saved } = setup();
    await expect(store.signOut(() => Promise.reject(new NetworkError('')))).rejects.toBeInstanceOf(
      NetworkError,
    );
    await flushWrites();
    expect(saved.token).toBe('refresh-1');

    requestTokens.mockRejectedValue(new ApiError(401, 'REFRESH_TOKEN_INVALID', ''));
    await store.refresh('access-1');
    await flushWrites();
    expect(saved.token).toBeNull();
  });

  it('저장이 느려도 로그인 직후 로그아웃하면 토큰이 남지 않는다', async () => {
    const { saved, storage } = createMemoryStorage();
    const { save } = storage;
    storage.save = async (refreshToken) => {
      await flushWrites();
      await save(refreshToken);
    };
    const store = new TokenStore(vi.fn<() => Promise<SessionTokens>>(), storage);

    store.start(FIRST);
    store.clear();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(saved.token).toBeNull();
  });

  it('저장소가 고장 나도 로그인은 쓸 수 있다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { storage } = createMemoryStorage();
    storage.save = () => Promise.reject(new Error('고장'));
    storage.load = () => Promise.reject(new Error('고장'));
    const store = new TokenStore(vi.fn<() => Promise<SessionTokens>>(), storage);

    await expect(store.restore()).resolves.toBeNull();
    store.start(FIRST);
    await flushWrites();

    expect(store.getAccessToken()).toBe('access-1');
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('저장이나 삭제가 한 번 실패하면 다시 해서 폐기된 토큰을 남기지 않는다', async () => {
    const { store, requestTokens, saved, storage } = setupRestart('refresh-1');
    requestTokens.mockResolvedValue(SECOND);
    vi.spyOn(storage, 'save').mockRejectedValueOnce(new Error('고장'));
    vi.spyOn(storage, 'clear').mockRejectedValueOnce(new Error('고장'));

    await store.restore();
    await flushWrites();
    expect(saved.token).toBe('refresh-2');

    store.clear();
    await flushWrites();
    expect(saved.token).toBeNull();
  });

  it('새 토큰을 끝내 저장하지 못하면 폐기된 옛 토큰을 지우고, 다음 저장은 그대로 한다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { store, requestTokens, saved, storage } = setupRestart('refresh-1');
    requestTokens.mockResolvedValue(SECOND);
    vi.spyOn(storage, 'save')
      .mockRejectedValueOnce(new Error('고장'))
      .mockRejectedValueOnce(new Error('고장'));

    await expect(store.restore()).resolves.toBe('access-2');
    await flushWrites();
    expect(saved.token).toBeNull();
    expect(store.getAccessToken()).toBe('access-2');

    store.start(OTHER_USER);
    await flushWrites();
    expect(saved.token).toBe('other-refresh-1');
    warn.mockRestore();
  });
});

describe('TokenStore.restore 앱을 다시 켰을 때', () => {
  it('저장된 토큰으로 새 토큰을 받고, 저장된 것도 새것으로 바꾼다', async () => {
    const { store, requestTokens, saved } = setupRestart('refresh-1');
    requestTokens.mockResolvedValue(SECOND);

    // 동시에 두 번 불러도 저장된 토큰은 한 번만 쓴다
    const results = await Promise.all([store.restore(), store.restore()]);
    await flushWrites();

    expect(results).toEqual(['access-2', 'access-2']);
    expect(requestTokens).toHaveBeenCalledExactlyOnceWith('refresh-1');
    expect(store.getAccessToken()).toBe('access-2');
    expect(saved.token).toBe('refresh-2');
    // 토큰을 받은 뒤 다시 불러도 새로 받지 않는다
    await expect(store.restore()).resolves.toBe('access-2');
    expect(requestTokens).toHaveBeenCalledTimes(1);
  });

  it('저장된 것이 없으면 서버에 묻지 않고 null', async () => {
    const { store, requestTokens } = setupRestart(null);

    await expect(store.restore()).resolves.toBeNull();
    expect(requestTokens).not.toHaveBeenCalled();
  });

  it('서버가 거절하면 저장된 것을 지우고 null', async () => {
    const { store, requestTokens, saved } = setupRestart('refresh-1');
    requestTokens.mockRejectedValue(new ApiError(401, 'REFRESH_TOKEN_INVALID', ''));

    await expect(store.restore()).resolves.toBeNull();
    await flushWrites();
    expect(saved.token).toBeNull();
  });

  it('서버에 닿지 못하면 저장된 것을 남기고, 다시 시도할 수 있다', async () => {
    const { store, requestTokens, saved } = setupRestart('refresh-1');
    requestTokens.mockRejectedValueOnce(new NetworkError('')).mockResolvedValueOnce(SECOND);

    await expect(store.restore()).rejects.toBeInstanceOf(NetworkError);
    expect(store.getAccessToken()).toBeNull();
    expect(saved.token).toBe('refresh-1');
    await expect(store.restore()).resolves.toBe('access-2');
  });
});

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
    const store = new TokenStore(requestTokens.mockReset(), createMemoryStorage().storage);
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
