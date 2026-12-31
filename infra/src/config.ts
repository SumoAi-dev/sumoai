import * as pulumi from '@pulumi/pulumi';

// 스택 설정(Pulumi.<stack>.yaml)을 한곳에서 읽는다. 값이 없으면 dev 에 맞는 작은 기본값을 쓴다.
const cfg = new pulumi.Config();

export const stack = pulumi.getStack();
export const project = pulumi.getProject();
// 리소스 이름 앞에 붙인다. 예: sumo-ai-dev-db
export const prefix = `${project}-${stack}`;

// true 면 삭제 보호를 켠다 (RDS deletionProtection, 마지막 스냅샷, S3 강제 삭제 끔).
export const protect = cfg.getBoolean('protect') ?? false;

export const apiPort = 4000;

export const config = {
  // RDS
  dbEngineVersion: cfg.get('dbEngineVersion') ?? '18', // 로컬 docker-compose 의 postgres:18 과 맞춘다
  dbInstanceClass: cfg.get('dbInstanceClass') ?? 'db.t4g.micro',
  dbAllocatedStorage: cfg.getNumber('dbAllocatedStorage') ?? 20,
  dbMultiAz: cfg.getBoolean('dbMultiAz') ?? false,
  dbBackupRetentionDays: cfg.getNumber('dbBackupRetentionDays') ?? 1,

  // 공용 스택(infra/shared). ECR 처럼 지우지 않고 계속 두는 리소스를 여기서 읽는다.
  // 형식: <조직>/<프로젝트>/<스택>. S3 backend 에서는 조직이 항상 'organization' 이라
  // 기본값은 organization/sumo-ai-shared/shared 가 된다.
  sharedStack: cfg.get('sharedStack') ?? `${pulumi.getOrganization()}/sumo-ai-shared/shared`,

  // ECS
  // CI 가 ECR 에 푸시한 이미지 태그. 없으면 서비스를 태스크 0개로 만든다 (처음 인프라만 올릴 때).
  imageTag: cfg.get('imageTag'),
  apiDesiredCount: cfg.getNumber('apiDesiredCount') ?? 1,
  apiCpu: cfg.getNumber('apiCpu') ?? 256,
  apiMemory: cfg.getNumber('apiMemory') ?? 512,
  logRetentionDays: cfg.getNumber('logRetentionDays') ?? 14,

  // ALB / 앱
  // 로드밸런서에 자동으로 연결할 주소. 비우면 DNS 를 건드리지 않는다.
  apiDomain: cfg.get('apiDomain'),
  certificateArn: cfg.get('certificateArn'),
  webOrigin: cfg.get('webOrigin') ?? 'http://localhost:8081',
  // 구글 OAuth 클라이언트 ID (쉼표로 여러 개). 비밀 값이 아니다. 비어 있으면 구글 로그인만 실패한다.
  googleClientIds: cfg.get('googleClientIds') ?? '',
  // 앱 서명 키의 SHA-256 (쉼표로 여러 개). 비밀 값이 아니다. 비어 있으면 초대 링크가 앱으로 바로 열리지 않는다.
  androidCertSha256: cfg.get('androidCertSha256') ?? '',
  // 초대 안내 페이지의 "앱 설치하기" 주소. 비어 있으면 버튼이 나오지 않는다.
  appInstallUrl: cfg.get('appInstallUrl') ?? '',
  // Claude API 키. `pulumi config set --secret anthropicApiKey` 로 넣는다.
  anthropicApiKey: cfg.getSecret('anthropicApiKey'),
  // Resend(메일 발송) API 키. `pulumi config set --secret resendApiKey` 로 넣는다.
  resendApiKey: cfg.getSecret('resendApiKey'),
  // 메일을 보내는 주소. 비밀 값이 아니다. 도메인은 infra/shared 의 메일 레코드와 맞춘다.
  mailFrom: cfg.get('mailFrom') ?? 'SUMO_AI <noreply@mail.sumo.ai.kr>',

  // 관리자 계정. 셋 다 넣으면 관리자 생성 태스크를 만든다. 저장소가 공개라서 모두 --secret 으로 넣는다.
  adminEmail: cfg.getSecret('adminEmail'),
  adminPassword: cfg.getSecret('adminPassword'),
  adminName: cfg.getSecret('adminName'),
};
