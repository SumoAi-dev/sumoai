import * as aws from '@pulumi/aws';

// 공용 스택: dev/prod 스택을 `pulumi destroy` 해도 남아야 하는 리소스.
//   - ECR: 이미지를 한 번 올리면 dev 에서 확인한 같은 이미지를 prod 에도 그대로 쓴다.
//   - HTTPS 인증서: 발급을 한 번만 받아 dev, prod 로드밸런서가 같이 쓴다.
// DNS 는 Route 53 이 아니라 도메인을 산 가비아에서 관리한다.
//
// dev/prod 스택은 StackReference 로 이 스택의 output 을 읽는다 (../src/config.ts 의 sharedStack).

const repo = new aws.ecr.Repository(
  'sumo-ai-api',
  {
    imageTagMutability: 'IMMUTABLE', // 같은 태그로 다른 이미지를 덮어쓰지 못하게
    imageScanningConfiguration: { scanOnPush: true },
    forceDelete: false, // 이미지가 남아 있으면 지우지 않는다
  },
  { protect: true }, // `pulumi destroy` 로도 지워지지 않는다
);

new aws.ecr.LifecyclePolicy('sumo-ai-api', {
  repository: repo.name,
  policy: JSON.stringify({
    rules: [
      {
        rulePriority: 1,
        description: '최근 이미지 50개만 남긴다',
        selection: { tagStatus: 'any', countType: 'imageCountMoreThan', countNumber: 50 },
        action: { type: 'expire' },
      },
    ],
  }),
});

export const ecrRepositoryUrl = repo.repositoryUrl;

// 가비아에서 산 도메인. 서브도메인(api, dev-api, www)은 와일드카드 하나로 모두 덮는다.
const domainName = 'sumo.ai.kr';

// 요청만 한다. 발급을 기다리는 CertificateValidation 을 넣으면 가비아에 검증 레코드를 넣을 때까지 배포가 멈춘다.
// 로드밸런서는 같은 리전(서울)의 인증서만 쓴다. CloudFront 용은 us-east-1 에 따로 요청해야 한다.
const certificate = new aws.acm.Certificate(
  'sumo-ai',
  {
    domainName,
    subjectAlternativeNames: [`*.${domainName}`],
    validationMethod: 'DNS',
  },
  { protect: true },
);

export const certificateArn = certificate.arn;
// 가비아 DNS 에 넣을 검증 레코드. 도메인과 와일드카드의 레코드가 같아서 하나만 넣는다.
// 가비아 호스트 칸에는 도메인을 뺀 앞부분만 넣으므로 미리 잘라 둔다. 자동 갱신에도 쓰이니 지우지 않는다.
const validationOption = certificate.domainValidationOptions[0]!;
export const certificateValidationRecord = {
  type: validationOption.resourceRecordType,
  host: validationOption.resourceRecordName.apply((name) => name.replace(`.${domainName}.`, '')),
  value: validationOption.resourceRecordValue,
};
