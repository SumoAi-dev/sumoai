import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './server';

// 핸들러가 없는 요청은 실수이므로 바로 실패시킨다.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
