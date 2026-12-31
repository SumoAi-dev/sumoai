import * as aws from '@pulumi/aws';

// 공용 스택: dev/prod 스택을 `pulumi destroy` 해도 남아야 하는 리소스.
//   - ECR: 이미지를 한 번 올리면 dev 에서 확인한 같은 이미지를 prod 에도 그대로 쓴다.
//   - HTTPS 인증서: 발급을 한 번만 받아 dev, prod 로드밸런서가 같이 쓴다.
//   - 도메인의 DNS(Route 53): 다시 만들면 네임서버가 바뀌어 가비아를 고쳐야 하므로 여기에 둔다.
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

// 가비아에서 산 도메인. 가비아에는 네임서버만 등록하고, 레코드는 모두 Route 53 에 둔다. 서브도메인(api, dev-api, www)은 와일드카드 하나로 모두 덮는다.
const domainName = 'sumo.ai.kr';

// 요청만 한다. 발급을 기다리는 CertificateValidation 을 넣으면 가비아의 네임서버를 바꿀 때까지 배포가 멈춘다.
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

const zone = new aws.route53.Zone('sumo-ai', { name: domainName }, { protect: true });

export const zoneId = zone.zoneId;
// 가비아의 도메인 네임서버를 이 4개로 바꾼다. 처음 한 번만 한다.
export const nameServers = zone.nameServers;

// 인증서 검증 레코드. 도메인과 와일드카드의 레코드가 같아서 하나만 넣는다.
// 인증서를 자동으로 갱신할 때도 AWS 가 확인하므로 지우지 않는다.
const validationOption = certificate.domainValidationOptions[0]!;
new aws.route53.Record(
  'sumo-ai-cert-validation',
  {
    zoneId: zone.zoneId,
    name: validationOption.resourceRecordName,
    type: validationOption.resourceRecordType,
    records: [validationOption.resourceRecordValue],
    ttl: 300,
  },
  { protect: true },
);

// 메일 발송(Resend)용 레코드. 값은 Resend > Domains > mail.sumo.ai.kr 에서 받은 것이고 비밀 값이 아니다.
const mailRecords = [
  {
    key: 'dkim',
    name: `resend._domainkey.mail.${domainName}`,
    type: 'TXT',
    value:
      'p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDUPqs9gIrRcbrNdEU54yffZPYzfCqq4pGu5oPsXjXO2mkrAbZN7JYC2X0uEX9n0NnZgnVLJ91aLliXaHG29wbqQJNir4x5EVr/tnIHhv0ZyTgjKXTksvSabKjMgmS4noqVABXhw/l2zm7CE/+DH/1BylSVAFbOlBKu1XBh1FBw7QIDAQAB',
  },
  {
    key: 'rsend',
    name: `rsend.mail.${domainName}`,
    type: 'CNAME',
    value: 'rsend-apne1.forge.rmta.net',
  },
  {
    key: 'send',
    name: `send.mail.${domainName}`,
    type: 'CNAME',
    value: 'send.forge.rmta.net',
  },
  // sumo.ai.kr 전체에 적용된다. p=none 은 메일을 막지 않는다.
  { key: 'dmarc', name: `_dmarc.${domainName}`, type: 'TXT', value: 'v=DMARC1; p=none;' },
];

for (const { key, name, type, value } of mailRecords) {
  new aws.route53.Record(
    `sumo-ai-mail-${key}`,
    { zoneId: zone.zoneId, name, type, records: [value], ttl: 300 },
    { protect: true },
  );
}
