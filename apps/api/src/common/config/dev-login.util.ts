// 개발용 로그인(POST /auth/dev-login)을 켤지 정한다. 비밀번호 없이 아무 사용자로 로그인되는 문이라 두 번 잠근다.
// ① DEV_LOGIN_ENABLED=true 일 때만 켠다 (기본은 꺼짐 → 경로 자체가 없어서 404)
// ② NODE_ENV=production 이면 ① 이 true 여도 서버를 띄우지 않는다 (켜 둔 채 배포하는 실수를 막는다)
export function resolveDevLoginEnabled(isRequested: boolean, nodeEnv: string | undefined): boolean {
  if (isRequested && nodeEnv === 'production') {
    throw new Error('운영 환경(NODE_ENV=production)에서는 DEV_LOGIN_ENABLED 를 켤 수 없습니다.');
  }
  return isRequested;
}
