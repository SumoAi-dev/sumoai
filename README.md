# Sumo_AI — AI 총무 약속방

pnpm 모노레포 보일러플레이트. 정해진 것만 넣었고, 아직 정하지 않은 것은 아래 "아직 비워 둔 것"에 적어 두었다.

## 구조

```
Sumo_AI/
├─ apps/
│  ├─ client/     Expo 58 (React Native 0.88, Expo Router) · TanStack Query
│  └─ api/        Express 5 · awilix(DI) · zod · Prisma 8 · tsdown 빌드
├─ packages/
│  ├─ shared/     client·api 가 같이 쓰는 타입 (HTTP 응답)
│  └─ config/     tsconfig 공통 설정 · env 로더
├─ env/           환경변수 파일 (.env.example → .env.development / .env.production)
├─ docker/dev.Dockerfile
└─ docker-compose.yml   postgres 18 (+ 선택: api)
```

| 버전                        |                                 |
| --------------------------- | ------------------------------- |
| Node                        | 26.7.0 (`.nvmrc`)               |
| pnpm                        | 12.21.0 (`packageManager` 고정) |
| TypeScript                  | 7.0.2                           |
| Expo / React Native / React | 58 / 0.88.2 / 19.3.0            |
| Prisma                      | 8.0.0-rc (릴리스 후보)          |

공통 버전은 `pnpm-workspace.yaml` 의 `catalog` 에서 한 번에 관리한다. react, react-native 는 Expo SDK 가 정한 버전을 따라야 해서 `apps/client/package.json` 에 직접 고정한다.

## 시작하기

Node 26.7.0, Docker Desktop, 그리고 폰에 **Expo Go** 앱(또는 Android 에뮬레이터 / iOS 시뮬레이터)이 있어야 한다.

```bash
npm install -g pnpm@12.21.0   # Node 25 부터 corepack 이 기본 포함되지 않는다
cp env/.env.example env/.env.development
pnpm install
docker compose up -d db       # 각자 로컬 DB
pnpm db:init                  # 테이블 만들기 (처음 한 번)
pnpm dev                      # client + api 같이 (따로: pnpm dev:client / pnpm dev:api)
```

- api: http://localhost:4000
- client: 터미널에 뜨는 QR 을 Expo Go 로 찍거나, `a`(Android) / `i`(iOS) 키를 누른다.
- 실제 폰에서는 `localhost` 가 폰 자신이라서 `EXPO_PUBLIC_API_URL` 을 내 컴퓨터 내부 IP 로 바꿔야 한다. (`env/.env.example` 주석 참고)
- client 는 폰·에뮬레이터와 연결해야 해서 도커로 띄우지 않는다. api 는 원하면 `docker compose up -d` 로 도커에서 띄울 수 있다.

## 자주 쓰는 명령 (루트에서)

| 명령             | 하는 일                                                              |
| ---------------- | -------------------------------------------------------------------- |
| `pnpm dev`       | client(Expo) + api 개발 서버                                         |
| `pnpm build`     | api 빌드 (tsdown → `apps/api/dist`). 앱 빌드는 배포 때 EAS 로 한다   |
| `pnpm typecheck` | 전체 타입 검사                                                       |
| `pnpm test`      | 전체 테스트 (vitest)                                                 |
| `pnpm lint`      | oxlint (타입 정보까지 쓰는 검사)                                     |
| `pnpm lint:fix`  | oxlint 가 고칠 수 있는 것은 자동으로 고치기                          |
| `pnpm format`    | prettier                                                             |
| `pnpm db:emit`   | `contract.prisma` 를 바꾼 뒤 타입(contract.json / .d.ts) 다시 만들기 |
| `pnpm db:init`   | 빈 DB 에 테이블 만들기                                               |
| `pnpm db:update` | 바뀐 contract 를 DB 에 반영                                          |

## 알아 둘 것

**client (Expo).** 화면은 `apps/client/src/app/` 에 파일로 만든다 (Expo Router, Next.js App Router 와 비슷한 방식). `_layout.tsx` 가 공통 틀이다.
스타일은 React Native 기본 `StyleSheet` 를 쓰고, 색과 간격은 `src/styles/theme.ts` 에 모아 둔다.
React Compiler 는 `app.config.ts` 의 `experiments.reactCompiler` 로 켜 두었다. 지금은 iOS/Android 만 쓰고, 웹이 필요해지면 `react-native-web`, `react-dom` 을 추가해 같은 코드로 웹을 빌드한다.

**Prisma 8.** 아직 릴리스 후보라 버전이 올라갈 때 바뀌는 부분이 있을 수 있다.
쿼리는 `db.orm.public.<모델>.where({ ... }).first()` 형태다. `apps/api/prisma-8.md` 에 Prisma 가 만든 요약이 있다.
DB 는 api 만 쓰기 때문에 별도 패키지로 빼지 않고 `apps/api/src/prisma/` (contract) 와 `src/providers/db.provider.ts` (클라이언트) 에 두었다. DB 를 직접 쓰는 앱이 더 생기면 그때 `packages/db` 로 뺀다.
`contract.json`, `contract.d.ts` 는 생성 파일이지만 커밋한다.

**pnpm 12 설치 스크립트.** pnpm 12 는 의존성의 설치 스크립트를 기본으로 막는다.
새 패키지가 막히면 `pnpm approve-builds` 로 허용하고, 결과가 `pnpm-workspace.yaml` 의 `allowBuilds` 에 남는다.

**환경변수.** 루트 `env/` 폴더에서 관리한다. `NODE_ENV` 에 따라 `.env.development` / `.env.production` 을 읽고,
`.env.{mode}.local` → `.env.local` → `.env.{mode}` → `.env` 순서로 먼저 읽은 값이 우선한다. 이미 들어와 있는 환경변수는 덮어쓰지 않는다.
client(`app.config.ts`), api(와 prisma.config.ts) 모두 `@sumo-ai/config/env` 의 `loadEnv()` 로 읽는다. api 는 `src/common/config/env.ts` 에서 zod 로 값을 검사한다.
client 앱 안에서 쓸 값은 `EXPO_PUBLIC_` 로 시작해야 하고, 번들 안에 그대로 들어가므로 비밀 값을 넣지 않는다.

**빌드 (tsdown).** api 는 `tsdown` 으로 `dist/main.mjs` 하나로 묶는다. `@sumo-ai/*` 패키지는 .ts 소스를 내보내므로 결과물 안에 같이 묶고,
express, prisma, pg 처럼 api 가 직접 의존하는 패키지는 묶지 않는다. 실행은 `pnpm --filter @sumo-ai/api start`.

**api 구조 (awilix DI).**

```
apps/api/src/
├─ main.ts              진입점: 컨테이너 생성 → 앱 생성 → listen
├─ app.ts               express 조립 (미들웨어, 라우트). listen 은 하지 않는다
├─ common/
│  ├─ config/env.ts     환경변수 읽기 + zod 검사
│  └─ di/container.ts   의존성 등록 (providers → repositories → services → controllers)
├─ controllers/         req/res 처리, 요청 검증, service 호출
├─ services/            비즈니스 로직
├─ repositories/        DB 접근
├─ providers/           외부 자원 (db 클라이언트, 외부 API 등)
├─ middlewares/         에러 처리, 인증 등
└─ prisma/              contract.prisma 와 생성 파일
```

새 클래스는 `container.ts` 에 이름을 붙여 등록하고, 생성자에서 `({ roomRepository }: Deps)` 처럼 그 이름으로 받는다.
종료(Ctrl+C, docker stop)는 Node 기본 동작에 맡기고, docker-compose 는 `init: true` 로 신호를 앱까지 전달한다. 시드 스크립트처럼 스스로 끝나야 하는 코드는 마지막에 `db.close()` 로 연결을 닫는다.

**lint (oxlint).** 설정은 루트 `.oxlintrc.json` 하나다. 확실한 버그(correctness)는 에러, 버그일 가능성이 높은 코드(suspicious)는 경고이고,
경고도 실패로 본다(`denyWarnings`). 타입 정보를 쓰는 규칙(처리 안 된 Promise 등)도 켜져 있다. client 는 React 규칙,
테스트 파일은 vitest 규칙이 추가된다. 규칙을 일부러 끌 때는 그 줄 위에 `// oxlint-disable-next-line 규칙이름` 과 이유를 적는다.

**테스트.** 각 앱에 `vitest.config.ts` 가 있고 테스트 파일은 `src/**/*.test.ts` 로 둔다.
api 는 `supertest` 로 express 앱을 서버 없이 바로 요청하고, client 는 `msw` 로 api 응답을 흉내 낸다 (`apps/client/src/test/server.ts`). client 는 지금 로직(api 호출 등)만 테스트하고, 화면 테스트 도구는 필요해질 때 추가한다.
테스트에서는 실제 DB 에 붙지 않는다.

## 아직 비워 둔 것

- 데이터 모델 (`contract.prisma` 는 비어 있다)
- 로그인 / 구글 캘린더 연동
- AI 연동 (API 를 쓸지, 경량 모델을 쓸지)
- 실시간 통신 (웹소켓 등), 채팅
- 푸시 알림
- 폰트 (Pretendard 를 앱에 넣을지)
- 배포 (api: AWS 구성, 운영용 Dockerfile, CI / 앱: EAS Build, 스토어 등록)
