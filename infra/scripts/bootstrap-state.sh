#!/usr/bin/env bash
# Pulumi state 를 둘 S3 버킷과, state 안의 시크릿을 암호화할 KMS 키를 만든다.
# AWS 계정마다 처음 한 번만 실행한다. 이미 있는 것은 건너뛰므로 다시 실행해도 된다.
#
# 이 버킷과 키는 Pulumi 로 만들지 않는다. state 를 저장할 곳이 먼저 있어야 Pulumi 가 동작하기 때문이다.
# 지우면 Pulumi 가 무엇을 만들었는지 잊어버리므로 절대 지우지 않는다.
#
# 실행: aws login 후 저장소 루트에서 bash infra/scripts/bootstrap-state.sh
set -euo pipefail

REGION="${AWS_REGION:-ap-northeast-2}"
ACCOUNT_ID="$(aws sts get-caller-identity --query Account --output text)"
BUCKET="sumo-ai-pulumi-state-${ACCOUNT_ID}"
KMS_ALIAS="alias/sumo-ai-pulumi"
BACKEND_URL="s3://${BUCKET}?region=${REGION}"
INFRA_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "AWS 계정 ${ACCOUNT_ID}, 리전 ${REGION}"

# --- S3 버킷 ---
if aws s3api head-bucket --bucket "$BUCKET" 2>/dev/null; then
  echo "버킷이 이미 있다: ${BUCKET}"
else
  aws s3api create-bucket --bucket "$BUCKET" --region "$REGION" \
    --create-bucket-configuration "LocationConstraint=${REGION}" >/dev/null
  echo "버킷을 만들었다: ${BUCKET}"
fi

# state 가 망가지거나 잘못 덮여도 이전 버전으로 되돌릴 수 있게 버전 관리를 켠다.
aws s3api put-bucket-versioning --bucket "$BUCKET" \
  --versioning-configuration Status=Enabled
# 예전 버전은 90일 뒤 지워서 쌓이지 않게 한다. 현재 state 는 지우지 않는다.
aws s3api put-bucket-lifecycle-configuration --bucket "$BUCKET" \
  --lifecycle-configuration '{"Rules":[{"ID":"expire-old-state-versions","Status":"Enabled","Filter":{},"NoncurrentVersionExpiration":{"NoncurrentDays":90}}]}' >/dev/null
aws s3api put-public-access-block --bucket "$BUCKET" \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-encryption --bucket "$BUCKET" \
  --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
aws s3api put-bucket-tagging --bucket "$BUCKET" \
  --tagging 'TagSet=[{Key=Project,Value=sumo-ai},{Key=ManagedBy,Value=bootstrap-state.sh}]'

# --- KMS 키 (DB 비밀번호 같은 state 안의 시크릿 암호화) ---
if aws kms describe-key --key-id "$KMS_ALIAS" --region "$REGION" >/dev/null 2>&1; then
  echo "KMS 키가 이미 있다: ${KMS_ALIAS}"
else
  KEY_ID="$(aws kms create-key --region "$REGION" \
    --description "Pulumi secrets for sumo-ai stacks" \
    --tags TagKey=Project,TagValue=sumo-ai TagKey=ManagedBy,TagValue=bootstrap-state.sh \
    --query KeyMetadata.KeyId --output text)"
  aws kms create-alias --region "$REGION" --alias-name "$KMS_ALIAS" --target-key-id "$KEY_ID"
  aws kms enable-key-rotation --region "$REGION" --key-id "$KEY_ID"
  echo "KMS 키를 만들었다: ${KMS_ALIAS}"
fi

# --- 두 Pulumi 프로젝트가 이 버킷을 쓰게 한다 ---
for f in "$INFRA_DIR/Pulumi.yaml" "$INFRA_DIR/shared/Pulumi.yaml"; do
  sed -i.bak "s|url: s3://.*|url: ${BACKEND_URL}|" "$f" && rm -f "$f.bak"
done

echo
echo "완료. backend 주소: ${BACKEND_URL}"
echo "infra/Pulumi.yaml, infra/shared/Pulumi.yaml 의 backend.url 을 이 주소로 바꿨다. 이 변경을 커밋한다."
