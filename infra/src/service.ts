import * as aws from '@pulumi/aws';
import * as awsx from '@pulumi/awsx';
import * as pulumi from '@pulumi/pulumi';
import { apiPort, config, prefix } from './config';
import type { Database } from './database';
import type { Network } from './network';
import type { AppSecrets } from './secrets';
import type { Storage } from './storage';

// ECS Fargate 서비스 + ALB, 그리고 DB 마이그레이션용 태스크 정의.
//
// 이미지 저장소(ECR)는 이 스택에 없다. 스택을 지워도 이미지가 남도록 공용 스택(infra/shared)에 두고,
// 여기서는 그 주소(repositoryUrl)만 받아 쓴다.
//
// 이미지는 Pulumi 가 빌드하지 않는다. CI 가 docker/api.Dockerfile 로 두 이미지를 만들어 푸시하고
//   <repo>:<tag>          (runtime: node dist/main.mjs)
//   <repo>:<tag>-migrate  (migrate: pnpm db:update)
// `pulumi config set imageTag <tag>` 후 `pulumi up` 으로 서비스를 새 이미지로 바꾼다.
export function createService(
  network: Network,
  database: Database,
  storage: Storage,
  appSecrets: AppSecrets,
  repositoryUrl: pulumi.Input<string>,
) {
  // 이미지가 아직 없으면 태스크를 띄우지 않는다. 태그 자리만 채워 둔다.
  const hasImage = config.imageTag !== undefined;
  const tag = config.imageTag ?? 'bootstrap';
  const apiImage = pulumi.interpolate`${repositoryUrl}:${tag}`;
  const migrateImage = pulumi.interpolate`${repositoryUrl}:${tag}-migrate`;

  // 마이그레이션은 DB 만 쓴다. 나머지 시크릿은 api 컨테이너에만 넣는다.
  const databaseSecrets = [{ name: 'DATABASE_URL', valueFrom: database.urlSecret.valueFrom }];
  const apiSecrets = [
    ...databaseSecrets,
    { name: 'JWT_ACCESS_SECRET', valueFrom: appSecrets.jwtAccessSecret.valueFrom },
    ...(appSecrets.anthropicApiKey
      ? [{ name: 'ANTHROPIC_API_KEY', valueFrom: appSecrets.anthropicApiKey.valueFrom }]
      : []),
    ...(appSecrets.resendApiKey
      ? [{ name: 'RESEND_API_KEY', valueFrom: appSecrets.resendApiKey.valueFrom }]
      : []),
  ];
  // 권한은 버전을 뺀 시크릿 arn 으로 준다.
  const secretArns = [
    database.urlSecret.arn,
    appSecrets.jwtAccessSecret.arn,
    ...(appSecrets.anthropicApiKey ? [appSecrets.anthropicApiKey.arn] : []),
    ...(appSecrets.resendApiKey ? [appSecrets.resendApiKey.arn] : []),
    ...(appSecrets.admin
      ? [appSecrets.admin.email.arn, appSecrets.admin.password.arn, appSecrets.admin.name.arn]
      : []),
  ];

  // --- IAM ---
  const ecsAssumeRole = aws.iam.assumeRolePolicyForPrincipal({
    Service: 'ecs-tasks.amazonaws.com',
  });

  // 실행 역할: ECS 가 이미지를 받고, 로그를 쓰고, 시크릿을 꺼내 환경변수로 넣을 때 쓴다.
  const executionRole = new aws.iam.Role(`${prefix}-api-exec`, { assumeRolePolicy: ecsAssumeRole });
  const executionPolicy = new aws.iam.RolePolicyAttachment(`${prefix}-api-exec`, {
    role: executionRole.name,
    policyArn: aws.iam.ManagedPolicy.AmazonECSTaskExecutionRolePolicy,
  });
  const secretsPolicy = new aws.iam.RolePolicy(`${prefix}-api-exec-secrets`, {
    role: executionRole.id,
    policy: {
      Version: '2012-10-17',
      Statement: [
        {
          Effect: 'Allow',
          Action: ['secretsmanager:GetSecretValue'],
          Resource: secretArns,
        },
      ],
    },
  });

  // 태스크 역할: 앱 코드가 AWS SDK 로 쓰는 권한. 키를 넣지 않고 이 역할로 S3 에 접근한다.
  const taskRole = new aws.iam.Role(`${prefix}-api-task`, { assumeRolePolicy: ecsAssumeRole });
  new aws.iam.RolePolicy(`${prefix}-api-task-s3`, {
    role: taskRole.id,
    policy: {
      Version: '2012-10-17',
      Statement: [
        { Effect: 'Allow', Action: ['s3:ListBucket'], Resource: [storage.bucket.arn] },
        {
          Effect: 'Allow',
          Action: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject'],
          Resource: [pulumi.interpolate`${storage.bucket.arn}/*`],
        },
      ],
    },
  });

  // --- ALB ---
  const albArgs: awsx.lb.ApplicationLoadBalancerArgs = {
    subnetIds: network.publicSubnetIds,
    securityGroups: [network.albSg.id],
    defaultTargetGroup: {
      port: apiPort,
      protocol: 'HTTP',
      targetType: 'ip',
      deregistrationDelay: 30,
      healthCheck: { path: '/health', matcher: '200', interval: 15, healthyThreshold: 2 },
    },
  };
  // 인증서가 있으면 443 으로 받고 80 은 443 으로 넘긴다. 없으면 80 만 연다.
  if (config.certificateArn) {
    albArgs.listeners = [
      {
        port: 80,
        protocol: 'HTTP',
        defaultActions: [
          {
            type: 'redirect',
            redirect: { protocol: 'HTTPS', port: '443', statusCode: 'HTTP_301' },
          },
        ],
      },
      { port: 443, protocol: 'HTTPS', certificateArn: config.certificateArn },
    ];
  }
  const alb = new awsx.lb.ApplicationLoadBalancer(`${prefix}-alb`, albArgs);

  // --- ECS ---
  const cluster = new aws.ecs.Cluster(prefix, {
    settings: [{ name: 'containerInsights', value: 'enabled' }],
  });

  const logGroup = new aws.cloudwatch.LogGroup(`${prefix}-api`, {
    retentionInDays: config.logRetentionDays,
  });

  // api 와 마이그레이션 태스크가 같이 쓰는 환경변수. 앱 env.ts 가 이 이름 그대로 읽는다.
  const environment = [
    { name: 'NODE_ENV', value: 'production' },
    { name: 'API_PORT', value: String(apiPort) },
    { name: 'WEB_ORIGIN', value: config.webOrigin },
    { name: 'GOOGLE_CLIENT_IDS', value: config.googleClientIds },
    { name: 'ANDROID_CERT_SHA256', value: config.androidCertSha256 },
    { name: 'APP_INSTALL_URL', value: config.appInstallUrl },
    { name: 'MAIL_FROM', value: config.mailFrom },
    { name: 'S3_BUCKET', value: storage.bucket.bucket },
    { name: 'AWS_REGION', value: aws.getRegionOutput().region },
  ];
  const logConfiguration = (streamPrefix: string) => ({
    logDriver: 'awslogs',
    options: {
      'awslogs-group': logGroup.name,
      'awslogs-region': aws.getRegionOutput().region,
      'awslogs-stream-prefix': streamPrefix,
    },
  });

  const service = new awsx.ecs.FargateService(
    `${prefix}-api`,
    {
      cluster: cluster.arn,
      desiredCount: hasImage ? config.apiDesiredCount : 0,
      // 새 태스크가 헬스체크를 통과하지 못하면 이전 버전으로 되돌린다.
      deploymentCircuitBreaker: { enable: true, rollback: true },
      healthCheckGracePeriodSeconds: 30,
      networkConfiguration: {
        subnets: network.publicSubnetIds,
        securityGroups: [network.appSg.id],
        assignPublicIp: true, // NAT 없이 ECR·Secrets Manager·S3 로 나가기 위해 필요
      },
      taskDefinitionArgs: {
        cpu: String(config.apiCpu),
        memory: String(config.apiMemory),
        executionRole: { roleArn: executionRole.arn },
        taskRole: { roleArn: taskRole.arn },
        logGroup: { existing: logGroup },
        container: {
          name: 'api',
          image: apiImage,
          essential: true,
          portMappings: [{ containerPort: apiPort, targetGroup: alb.defaultTargetGroup }],
          environment,
          secrets: apiSecrets,
          logConfiguration: logConfiguration('api'),
          // docker-compose 의 init: true 와 같은 역할. SIGTERM 을 node 까지 전달한다.
          linuxParameters: { initProcessEnabled: true },
        },
      },
    },
    { dependsOn: [executionPolicy, secretsPolicy] },
  ); // 권한이 붙기 전에 태스크가 뜨면 시크릿을 못 읽는다

  // 마이그레이션은 서비스가 아니라 한 번 돌고 끝나는 태스크로 실행한다 (배포 파이프라인에서 서비스 업데이트 전에).
  //   aws ecs run-task --cluster <clusterName> --task-definition <migrateTaskDefinition> --launch-type FARGATE \
  //     --network-configuration "awsvpcConfiguration={subnets=[...],securityGroups=[<appSg>],assignPublicIp=ENABLED}"
  const migrateTask = new awsx.ecs.FargateTaskDefinition(`${prefix}-migrate`, {
    cpu: '256',
    memory: '512',
    executionRole: { roleArn: executionRole.arn },
    taskRole: { roleArn: taskRole.arn },
    logGroup: { existing: logGroup },
    container: {
      name: 'migrate',
      image: migrateImage,
      essential: true,
      environment,
      secrets: databaseSecrets,
      logConfiguration: logConfiguration('migrate'),
    },
  });

  // 관리자 계정도 한 번 돌고 끝나는 태스크로 만든다. 마이그레이션을 끝낸 뒤 같은 방법으로 실행한다.
  // 이미 있는 계정이면 확인 질문에 답할 수 없어서 아무것도 바꾸지 않고 끝난다.
  const seedAdminTask = appSecrets.admin
    ? new awsx.ecs.FargateTaskDefinition(`${prefix}-seed-admin`, {
        cpu: '256',
        memory: '512',
        executionRole: { roleArn: executionRole.arn },
        taskRole: { roleArn: taskRole.arn },
        logGroup: { existing: logGroup },
        container: {
          name: 'seed-admin',
          image: migrateImage, // 스크립트를 실행할 소스와 tsx 가 들어 있다
          command: ['pnpm', '--filter', '@sumo-ai/api', 'seed:admin'],
          essential: true,
          environment,
          secrets: [
            ...databaseSecrets,
            // 앱 env.ts 가 시작할 때 있는지 검사한다
            { name: 'JWT_ACCESS_SECRET', valueFrom: appSecrets.jwtAccessSecret.valueFrom },
            { name: 'ADMIN_EMAIL', valueFrom: appSecrets.admin.email.valueFrom },
            { name: 'ADMIN_PASSWORD', valueFrom: appSecrets.admin.password.valueFrom },
            { name: 'ADMIN_NAME', valueFrom: appSecrets.admin.name.valueFrom },
          ],
          logConfiguration: logConfiguration('seed-admin'),
        },
      })
    : undefined;

  return {
    clusterName: cluster.name,
    serviceName: service.service.name,
    migrateTaskDefinitionArn: migrateTask.taskDefinition.arn,
    seedAdminTaskDefinitionArn: seedAdminTask?.taskDefinition.arn,
    loadBalancer: alb.loadBalancer,
  };
}
