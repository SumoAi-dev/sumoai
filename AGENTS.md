# AGENTS.md

AI 에이전트가 이 저장소에서 코드를 쓰거나 리뷰할 때 따르는 규칙이다.
아래는 요약이고, 예시와 전체 규칙은 [docs/CONVENTION.md](docs/CONVENTION.md) 에 있다. 둘이 다르면 docs/CONVENTION.md 를 따른다.

## 프로젝트

- pnpm 모노레포. `apps/client` 는 Expo (React Native, Expo Router), `apps/api` 는 Express 5 · awilix(DI) · zod · Prisma
- 실행 방법과 구조는 [README.md](README.md) 참고

## 이름 짓기

- 변수 · 함수: camelCase
- 클래스 · 컴포넌트 · 타입: PascalCase
- 상수: UPPER_SNAKE_CASE. 모듈 최상위에 있고 바뀌지 않는 원시값 · 설정값에만 쓴다. 함수 안의 `const` 는 camelCase
- 불리언: `is` · `has` · `can` · `should` 로 시작한다
- 약어도 일반 단어처럼 쓴다: `userId`, `apiUrl`, `HttpClient` (`userID`, `APIURL` 금지)
- 인터페이스에 `I` 접두사를 붙이지 않는다
- 컴포넌트 props 타입은 `컴포넌트명Props`
- 이벤트 핸들러: props 는 `onXxx`, 구현은 `handleXxx` 로 짝을 맞춘다

## 파일 · 폴더

- 폴더: kebab-case
- api: kebab-case + 역할 접미사. 예: `user-profile.service.ts`
  - 접미사: `.controller` `.service` `.repository` `.dto` `.module` `.provider` `.middleware` `.type` `.util` `.constant` `.test`
- client: 컴포넌트는 PascalCase (`ProfileCard.tsx`), 훅과 나머지 파일은 camelCase (`useUserProfile.ts`, `queryKeys.ts`)
  - `src/app/` 아래 Expo Router 라우트 파일은 kebab-case. `_layout.tsx`, `index.tsx`, `[id].tsx` 같은 예약 이름은 그대로 둔다
- 테스트 파일: `대상파일명.test.ts`

## Git

- 태그: `feat` `fix` `refactor` `style` `docs` `chore` 만 쓴다
- 커밋 메시지: `태그: 제목`. 예: `feat: 채팅방 정보 패널 추가`
- 브랜치: `태그/브랜치명`. 반드시 영어로 쓰고 띄어쓰기는 `-` 로 잇는다. 예: `feat/chat-room-ui` (`main`, `develop` 은 예외)
