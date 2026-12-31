import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { server } from '@/test/server';
import { getMessages } from './rooms';

it('메시지를 한 번에 100개씩 받고, 다음 페이지는 before 를 붙인다', async () => {
  const queries: string[] = [];
  server.use(
    http.get('http://localhost:4000/rooms/1/messages', ({ request }) => {
      queries.push(new URL(request.url).search);
      return HttpResponse.json({ messages: [], nextCursor: null });
    }),
  );

  await getMessages('1', null, 'token');
  await getMessages('1', '50', 'token');

  expect(queries).toEqual(['?limit=100', '?limit=100&before=50']);
});
