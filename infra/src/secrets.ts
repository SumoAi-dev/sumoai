import * as aws from '@pulumi/aws';
import * as pulumi from '@pulumi/pulumi';
import * as random from '@pulumi/random';
import { config, prefix, protect } from './config';

// 시크릿을 만들고 값을 넣는다. ECS 가 환경변수로 넣어 준다.
export function createSecret(name: string, value: pulumi.Input<string>) {
  const secret = new aws.secretsmanager.Secret(`${prefix}-${name}`, {
    name: `${prefix}/${name}`,
    recoveryWindowInDays: protect ? 7 : 0, // dev 는 바로 지워서 같은 이름으로 다시 만들 수 있게
  });
  const version = new aws.secretsmanager.SecretVersion(`${prefix}-${name}`, {
    secretId: secret.id,
    secretString: value,
  });
  return {
    // 값의 arn 은 시크릿의 arn 과 같다. 이쪽을 쓰면 값이 들어간 뒤에 ECS 가 만들어진다.
    arn: version.arn,
    // 버전까지 적어서, 값을 바꾸면 태스크 정의가 바뀌고 서버가 새 값으로 다시 뜬다. 형식: <arn>:<json 키>:<단계>:<버전>
    valueFrom: pulumi.interpolate`${version.arn}:::${version.versionId}`,
  };
}

// api 만 쓰는 시크릿. DATABASE_URL 은 database.ts 에 있다.
export function createAppSecrets() {
  // 토큰 서명 키는 스택마다 새로 만든다. 개발용 키를 운영에 쓰지 않는다. 바뀌면 발급한 액세스 토큰을 쓸 수 없다.
  const jwtAccessSecret = new random.RandomPassword(`${prefix}-jwt-access-secret`, {
    length: 64,
    special: false,
  });

  return {
    jwtAccessSecret: createSecret('jwt-access-secret', jwtAccessSecret.result),
    // 밖에서 받은 키라 직접 넣는다: pulumi config set --secret anthropicApiKey
    // 없으면 서버는 뜨고 AI 요청만 실패한다.
    anthropicApiKey: config.anthropicApiKey
      ? createSecret('anthropic-api-key', config.anthropicApiKey)
      : undefined,
    // 밖에서 받은 키라 직접 넣는다: pulumi config set --secret resendApiKey
    // 없으면 서버는 뜨고 메일 발송만 실패한다.
    resendApiKey: config.resendApiKey
      ? createSecret('resend-api-key', config.resendApiKey)
      : undefined,
    // 관리자 생성 태스크만 쓴다. 태스크 정의에 값이 보이지 않게 이메일과 이름도 시크릿으로 넣는다.
    admin:
      config.adminEmail && config.adminPassword && config.adminName
        ? {
            email: createSecret('admin-email', config.adminEmail),
            password: createSecret('admin-password', config.adminPassword),
            name: createSecret('admin-name', config.adminName),
          }
        : undefined,
  };
}

export type AppSecrets = ReturnType<typeof createAppSecrets>;
