import { Router } from 'express';
import type { Env } from '#common/config/env.ts';
import { renderInvitePage, renderInvalidInvitePage } from '#common/utils/invite-page.util.ts';
import { inviteParamsSchema } from './invite.dto.ts';

type Deps = {
  env: Pick<Env, 'androidCertFingerprints' | 'appInstallUrl'>;
};

// apps/client/app.config.ts 의 android.package 와 같아야 한다.
const ANDROID_PACKAGE = 'com.sumoai.app';

// 초대 링크(https://<주소>/invite/<초대 코드>)를 앱과 이어 준다. controller.ts 에서 맨 앞(/)에 붙는다.
// 앱이 있으면 폰이 링크를 바로 앱으로 열어서 이 서버까지 오지 않는다. 앱이 없을 때만 안내 페이지가 보인다.
export class AppLinkController {
  readonly router = Router();

  constructor({ env }: Deps) {
    // Android 가 앱을 설치할 때 읽어서, 이 주소의 링크를 우리 앱으로 열어도 되는지 확인한다.
    this.router.get('/.well-known/assetlinks.json', (_req, res) => {
      res.json(
        env.androidCertFingerprints.length === 0
          ? []
          : [
              {
                relation: ['delegate_permission/common.handle_all_urls'],
                target: {
                  namespace: 'android_app',
                  package_name: ANDROID_PACKAGE,
                  sha256_cert_fingerprints: env.androidCertFingerprints,
                },
              },
            ],
      );
    });

    // 초대가 만료됐는지는 앱의 초대 화면이 알려 준다. 여기서는 코드 모양만 보고 DB 는 읽지 않는다.
    this.router.get('/invite/:inviteCode', (req, res) => {
      res.set({
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'",
        // 설치 페이지로 넘어갈 때 초대 코드가 든 주소를 넘기지 않는다
        'Referrer-Policy': 'no-referrer',
        'X-Robots-Tag': 'noindex',
      });
      const params = inviteParamsSchema.safeParse(req.params);
      if (!params.success) {
        res.status(404).type('html').send(renderInvalidInvitePage());
        return;
      }
      res.type('html').send(
        renderInvitePage({
          inviteCode: params.data.inviteCode,
          installUrl: env.appInstallUrl,
        }),
      );
    });
  }
}
