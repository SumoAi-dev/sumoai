import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.ts';
import { createContainer } from '#common/di/container.ts';

describe('GET /health', () => {
  it('api 상태를 돌려준다', async () => {
    const res = await request(createApp(createContainer())).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, service: 'api' });
  });

  it('잘못된 JSON 은 400 으로 돌려준다', async () => {
    const res = await request(createApp(createContainer()))
      .post('/ai/summary')
      .set('Content-Type', 'application/json')
      .send('{');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});

// 서버가 접속 주소를 무엇으로 보는지 확인한다
async function getIp(isProduction: boolean, forwardedFor: string) {
  const { env, controller } = createContainer();
  const app = createApp({ env: { ...env, isProduction }, controller });
  app.get('/test-ip', (req, res) => {
    res.json({ ip: req.ip });
  });
  const res = await request(app).get('/test-ip').set('X-Forwarded-For', forwardedFor);
  expect(res.status).toBe(200);
  return res.body.ip;
}

describe('접속 주소 (req.ip)', () => {
  it('운영에서는 로드밸런서가 적어 준 주소를 쓴다', async () => {
    expect(await getIp(true, '203.0.113.1')).toBe('203.0.113.1');
    expect(await getIp(true, '203.0.113.2')).toBe('203.0.113.2');
  });

  it('운영에서도 접속자가 지어낸 주소는 믿지 않는다', async () => {
    // 로드밸런서는 받은 값 뒤에 진짜 주소를 덧붙인다
    expect(await getIp(true, '1.2.3.4, 203.0.113.1')).toBe('203.0.113.1');
  });

  it('개발에서는 X-Forwarded-For 를 무시한다', async () => {
    expect(await getIp(false, '203.0.113.1')).toContain('127.0.0.1');
  });
});
