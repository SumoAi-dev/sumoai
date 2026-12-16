import * as aws from '@pulumi/aws';

// 공용 스택: dev/prod 스택을 `pulumi destroy` 해도 남아야 하는 리소스.
//   - ECR: 이미지를 한 번 올리면 dev 에서 확인한 같은 이미지를 prod 에도 그대로 쓴다.
// 도메인이 정해지면 Route 53 hosted zone 도 여기에 둔다.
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
