import * as aws from '@pulumi/aws';
import { prefix, protect } from './config';

// 앱 파일용 비공개 버킷. 앱은 ECS 태스크 역할(service.ts)로 접근하고,
// 폰에서 올리고 받을 때는 api 가 presigned URL 을 만들어 준다.
export function createStorage() {
  const bucket = new aws.s3.Bucket(
    `${prefix}-files`,
    { forceDestroy: !protect }, // dev 는 파일이 남아 있어도 스택을 지울 수 있게
    { protect },
  );

  new aws.s3.BucketPublicAccessBlock(`${prefix}-files`, {
    bucket: bucket.id,
    blockPublicAcls: true,
    blockPublicPolicy: true,
    ignorePublicAcls: true,
    restrictPublicBuckets: true,
  });

  new aws.s3.BucketOwnershipControls(`${prefix}-files`, {
    bucket: bucket.id,
    rule: { objectOwnership: 'BucketOwnerEnforced' },
  });

  new aws.s3.BucketServerSideEncryptionConfiguration(`${prefix}-files`, {
    bucket: bucket.id,
    rules: [{ applyServerSideEncryptionByDefault: { sseAlgorithm: 'AES256' } }],
  });

  new aws.s3.BucketVersioning(`${prefix}-files`, {
    bucket: bucket.id,
    versioningConfiguration: { status: protect ? 'Enabled' : 'Disabled' },
  });

  return { bucket };
}

export type Storage = ReturnType<typeof createStorage>;
