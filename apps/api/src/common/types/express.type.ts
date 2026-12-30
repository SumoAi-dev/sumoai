// res.locals 에 담는 값의 타입. require-auth.middleware.ts 가 확인을 통과한 사용자의 id 를 넣는다.
// tsconfig 가 src 전체를 읽으므로 import 하지 않아도 모든 파일에 적용된다.
declare global {
  namespace Express {
    interface Locals {
      userId?: string;
    }
  }
}
