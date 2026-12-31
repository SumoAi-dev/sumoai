import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestApp } from '../test/create-test-app.util.ts';

const INVITE_CODE = 'liEo_Fv8-A';
const FINGERPRINT = Array.from({ length: 32 }, () => 'AB').join(':');

describe('GET /.well-known/assetlinks.json', () => {
  it('우리 앱과 서명 키를 JSON 으로 알려 준다', async () => {
    const { app } = createTestApp({ androidCertFingerprints: [FINGERPRINT] });

    const res = await request(app).get('/.well-known/assetlinks.json');

    expect(res.status).toBe(200);
    expect(res.type).toBe('application/json');
    expect(res.body).toEqual([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.sumoai.app',
          sha256_cert_fingerprints: [FINGERPRINT],
        },
      },
    ]);
  });

  it('서명 키를 넣지 않았으면 빈 목록을 돌려준다', async () => {
    const { app } = createTestApp();

    const res = await request(app).get('/.well-known/assetlinks.json');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});

describe('GET /invite/:inviteCode', () => {
  it('로그인하지 않아도 앱에서 여는 버튼이 있는 안내 페이지를 보여 준다', async () => {
    const { app } = createTestApp();

    const res = await request(app).get(`/invite/${INVITE_CODE}`);

    expect(res.status).toBe(200);
    expect(res.type).toBe('text/html');
    expect(res.text).toContain(`href="sumoai://invite/${INVITE_CODE}"`);
    expect(res.text).not.toContain('앱 설치하기');
  });

  it('설치 주소가 있으면 설치 버튼도 보여 준다', async () => {
    const { app } = createTestApp({ appInstallUrl: 'https://example.com/app?a=1&b="2"' });

    const res = await request(app).get(`/invite/${INVITE_CODE}`);

    expect(res.text).toContain('href="https://example.com/app?a=1&amp;b=&quot;2&quot;"');
  });

  it.each(['short', 'too-long-code', '%22%3E%3Cscript%3E'])(
    '코드 모양이 올바르지 않으면 코드를 싣지 않은 404 페이지를 보여 준다 (%s)',
    async (inviteCode) => {
      const { app } = createTestApp();

      const res = await request(app).get(`/invite/${inviteCode}`);

      expect(res.status).toBe(404);
      expect(res.type).toBe('text/html');
      expect(res.text).not.toContain('sumoai://');
      expect(res.text).not.toContain('<script>');
    },
  );
});
