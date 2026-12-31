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
├─ infra/         Pulumi (AWS: VPC · ECS Fargate · RDS · S3)
├─ env/           환경변수 파일 (.env.example → .env.development / .env.production)
├─ docker/
│  ├─ dev.Dockerfile   개발용 (소스를 볼륨으로 마운트)
│  └─ api.Dockerfile   운영용 (ECS). runtime / migrate 두 타깃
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
- client: 터미널에 뜨는 QR 을 Expo Go 로 찍거나, `a`(Android) / `i`(iOS) / `w`(웹 브라우저) 키를 누른다. 웹은 http://localhost:8081 로도 열린다.
  `pnpm dev` 는 api 와 client 를 한 터미널에서 같이 띄워서 QR 과 단축키가 나오지 않는다. 폰·키 단축키가 필요하면 터미널 두 개로 `pnpm dev:api` 와 `cd apps/client && pnpm dev` 를 따로 띄운다.
- 실제 폰에서는 `localhost` 가 폰 자신이라서 `EXPO_PUBLIC_API_URL` 을 내 컴퓨터 내부 IP 로 바꿔야 한다. (`env/.env.example` 주석 참고)
- client 는 폰·에뮬레이터와 연결해야 해서 도커로 띄우지 않는다. api 는 원하면 `docker compose up -d` 로 도커에서 띄울 수 있다.
- 도커 DB 는 내 컴퓨터에서 **5433** 포트로 연다. 컴퓨터에 PostgreSQL(Postgres.app, 윈도우 서비스 등)이 이미 5432 를 쓰고 있어도 겹치지 않게 하려는 것이다.
  예전에 만든 `env/.env.development` 가 있다면 `DATABASE_URL` 의 포트를 `5433` 으로 바꾸고, `docker compose up -d db` 로 컨테이너를 다시 만든다.
- DBeaver 같은 DB 도구로 볼 때: Host `localhost`, Port `5433`, Database / Username / Password 모두 `sumo_ai`.
  앱 테이블은 `public` 스키마에 생긴다. `prisma` 스키마의 테이블은 Prisma 가 내부 관리용으로 만든 것이다.

### 윈도우에서 시작하기

순서는 위와 같고, 아래만 다르다.

**설치**

- Docker Desktop 은 설치할 때 **Use WSL 2** 를 켠다. 처음 켤 때 WSL 업데이트를 하라고 하면 하고 재부팅한다.
  "가상화가 꺼져 있다"는 오류가 나면 BIOS 에서 가상화(Intel VT-x / AMD SVM)를 켠다.
- Node 는 [nvm-windows](https://github.com/coreybutler/nvm-windows) 로 설치한다. `.nvmrc` 를 자동으로 읽지 않으므로 버전을 직접 적는다.

```powershell (nvm 설치 되어있는 경우, 없는 경우 해당 버전으로 업데이트하기)
nvm install 26.7.0
nvm use 26.7.0
npm install -g pnpm@12.21.0
```

**처음 시작 (PowerShell)**

```powershell
copy env\.env.example env\.env.development
pnpm install
docker compose up -d db
pnpm db:init
pnpm dev
```

**자주 막히는 것**

- **5433 포트 충돌.** 도커 DB 는 5433 을 쓰므로 윈도우에 깔린 PostgreSQL(기본 5432)과는 보통 겹치지 않는다.
  그래도 `docker compose up -d db` 가 `port is already allocated` 로 실패하면 다른 프로그램이 5433 을 쓰고 있는 것이다.
  `Get-NetTCPConnection -LocalPort 5433 -State Listen` 으로 확인하고 그 프로그램을 끈다.
- **api 는 도커가 아니라 내 컴퓨터에서 띄운다.** 윈도우 폴더를 컨테이너에 마운트하면 파일 변경이 컨테이너에 전달되지 않아 `tsx watch` 자동 재시작이 안 될 수 있다. DB 만 도커로 띄우고 api 는 `pnpm dev` (또는 `pnpm dev:api`) 로 띄운다.
- **줄바꿈.** 저장소는 루트 `.gitattributes` 로 LF 를 쓴다. 에디터도 LF 로 저장하게 둔다 (VS Code 오른쪽 아래 `CRLF` → `LF`).
  `.gitattributes` 가 들어오기 전에 clone 했다면 한 번 `git add --renormalize .` 로 맞춘다.
- **iOS 시뮬레이터는 쓸 수 없다.** Android 에뮬레이터(Android Studio) 나 실제 폰의 Expo Go 를 쓴다.
  - Android 에뮬레이터: `EXPO_PUBLIC_API_URL=http://10.0.2.2:4000`
  - 실제 폰: `ipconfig` 의 IPv4 주소를 넣는다 (예: `http://192.168.0.12:4000`). 폰과 PC 는 같은 와이파이에 있어야 한다.
  - 처음 실행할 때 Windows 방화벽 창이 뜨면 **개인 네트워크** 허용을 누른다. 안 누르면 폰에서 접속이 안 된다.

## 코드 컨벤션

이름 짓기, 파일 · 폴더 이름, 커밋 메시지 · 브랜치 규칙은 [docs/CONVENTION.md](docs/CONVENTION.md) 에 있다.

## 자주 쓰는 명령 (루트에서)

| 명령                | 하는 일                                                               |
| ------------------- | --------------------------------------------------------------------- |
| `pnpm dev`          | client(Expo) + api 개발 서버                                          |
| `pnpm build`        | api 빌드 (tsdown → `apps/api/dist`). 앱 빌드는 배포 때 EAS 로 한다    |
| `pnpm bundle:check` | 앱(Android) JS 번들이 만들어지는지 검사. 앱 파일(apk)은 만들지 않는다 |
| `pnpm typecheck`    | 전체 타입 검사                                                        |
| `pnpm test`         | 전체 테스트 (vitest)                                                  |
| `pnpm lint`         | oxlint (타입 정보까지 쓰는 검사)                                      |
| `pnpm lint:fix`     | oxlint 가 고칠 수 있는 것은 자동으로 고치기                           |
| `pnpm format`       | prettier                                                              |
| `pnpm db:emit`      | `contract.prisma` 를 바꾼 뒤 타입(contract.json / .d.ts) 다시 만들기  |
| `pnpm db:init`      | 빈 DB 에 테이블 만들기                                                |
| `pnpm db:update`    | 바뀐 contract 를 DB 에 반영                                           |
| `pnpm db:seed`      | 로컬 DB 를 전부 비우고 개발용 예시 데이터(관리자 포함) 다시 넣기      |
| `pnpm seed:admin`   | env 의 ADMIN_* 값으로 관리자 계정 만들기 (DB 를 비우지 않음)          |

## 알아 둘 것

**client (Expo).** 화면은 `apps/client/src/app/` 에 파일로 만든다 (Expo Router, Next.js App Router 와 비슷한 방식). `_layout.tsx` 가 공통 틀이다.
스타일은 React Native 기본 `StyleSheet` 를 쓰고, 색과 간격은 `src/styles/theme.ts` 에 모아 둔다.
React Compiler 는 `app.config.ts` 의 `experiments.reactCompiler` 로 켜 두었다. 앱은 iOS/Android 용이지만, 개발 중에 폰 없이 빠르게 보려고 웹(`react-native-web`)도 켜 두었다.
웹에서 잘 보여도 폰에서는 다르게 보일 수 있으니 최종 확인은 폰·에뮬레이터에서 한다.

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

**client 구조.**

```
apps/client/src/
├─ app/                 화면(라우트). Expo Router 가 파일 경로로 화면을 만든다
│  └─ _layout.tsx       공통 틀. AppProviders 로 앱 전체를 감싼다
├─ providers/
│  └─ AppProviders.tsx  앱 전체 Provider 모음 (QueryClient 등). 새 Provider 는 여기에 추가한다
├─ lib/
│  ├─ api/
│  │  ├─ client.ts      fetch 공통 처리 (apiGet, base URL, 에러)
│  │  ├─ health.ts      도메인별 요청 함수 (getHealth). React 를 쓰지 않는다
│  │  └─ index.ts       바깥에서는 '@/lib/api' 로만 가져온다
│  └─ queryKeys.ts      react-query 의 query key 모음
├─ hooks/
│  ├─ queries/          lib/api 를 react-query 로 감싼 훅 (useHealthQuery)
│  └─ common/           api 와 상관없는 공용 훅
├─ components/
│  └─ ui/               도메인과 상관없는 공용 컴포넌트
├─ styles/theme.ts      색, 간격
└─ test/                msw 서버, 테스트 설정
```

새 API 를 붙일 때는 아래 순서로 만든다. 화면에서는 훅만 가져다 쓴다.

1. `lib/api/<도메인>.ts` 에 요청 함수를 만들고 `lib/api/index.ts` 에서 내보낸다. 응답 타입은 `@sumo-ai/shared` 의 것을 쓴다.
2. `lib/queryKeys.ts` 에 key 를 함수로 추가한다 (`queryKeys.trips.all()`).
3. `hooks/queries/use<이름>Query.ts` 에 훅을 만들고 `export default` 로 내보낸다.

```ts
// hooks/queries/useHealthQuery.ts
import { useQuery } from '@tanstack/react-query';
import { getHealth } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';

function useHealthQuery() {
  return useQuery({
    queryKey: queryKeys.health.all(),
    queryFn: getHealth,
  });
}

export default useHealthQuery;
```

QueryClient 는 `AppProviders` 에서 `useState` 로 한 번만 만든다. 이 앱은 서버 렌더링을 하지 않아서 (`app.config.ts` 의 `web.output: 'single'`) Next.js 처럼 서버/브라우저를 나눌 필요가 없다.

**lint (oxlint).** 설정은 루트 `.oxlintrc.json` 하나다. 확실한 버그(correctness)는 에러, 버그일 가능성이 높은 코드(suspicious)는 경고이고,
경고도 실패로 본다(`denyWarnings`). 타입 정보를 쓰는 규칙(처리 안 된 Promise 등)도 켜져 있다. client 는 React 규칙,
테스트 파일은 vitest 규칙이 추가된다. 규칙을 일부러 끌 때는 그 줄 위에 `// oxlint-disable-next-line 규칙이름` 과 이유를 적는다.

**테스트.** 각 앱에 `vitest.config.ts` 가 있고 테스트 파일은 `src/**/*.test.ts` 로 둔다.
api 는 `supertest` 로 express 앱을 서버 없이 바로 요청하고, client 는 `msw` 로 api 응답을 흉내 낸다 (`apps/client/src/test/server.ts`). client 는 지금 로직(api 호출 등)만 테스트하고, 화면 테스트 도구는 필요해질 때 추가한다.
테스트에서는 실제 DB 에 붙지 않는다.

## 인프라 (Pulumi)

`infra/` 에 AWS 구성이 TypeScript 로 있다. Pulumi 프로젝트가 두 개다.

- `infra/` (`sumo-ai`): 껐다 켜는 환경. 스택은 `dev`, `prod` 두 개이고 같은 코드에 설정(`Pulumi.<stack>.yaml`)만 다르다.
- `infra/shared/` (`sumo-ai-shared`): 한 번 만들고 지우지 않는 공용 리소스. 스택은 `shared` 하나이고 ECR(이미지 저장소), HTTPS 인증서, 도메인 DNS(Route 53)가 있다.
  dev/prod 는 `StackReference` 로 이 스택의 `ecrRepositoryUrl` 을 읽는다. 그래서 dev 스택을 destroy 해도 올려 둔 이미지는 남는다.

평소 개발은 위의 "시작하기"처럼 로컬 도커로 하고, AWS `dev` 스택은 배포를 확인할 때만 켠다 (ALB·RDS 는 켜 둔 시간만큼 비용이 나온다).

```
infra/
├─ Pulumi.yaml             프로젝트 정의 + state 저장 위치 (backend.url)
├─ Pulumi.dev.yaml         dev 설정 (작은 크기, 삭제 보호 없음)
├─ Pulumi.prod.yaml        prod 설정 (RDS Multi-AZ, 삭제 보호, 태스크 1개)
├─ index.ts                모듈 조립 + output (shared 스택에서 ECR 주소를 읽는다)
├─ shared/                 공용 스택 (지우지 않음)
│  ├─ Pulumi.yaml
│  ├─ Pulumi.shared.yaml
│  └─ index.ts             ECR, HTTPS 인증서, 도메인 DNS (protect: destroy 로도 지워지지 않음)
├─ scripts/
│  └─ bootstrap-state.sh   state 용 S3 버킷과 KMS 키 만들기 (계정마다 처음 한 번)
└─ src/
   ├─ config.ts            스택 설정 읽기 (기본값은 여기)
   ├─ network.ts           VPC (public / isolated 서브넷, NAT 없음), 보안그룹
   ├─ database.ts          RDS PostgreSQL 18 + DATABASE_URL 시크릿 (Secrets Manager)
   ├─ secrets.ts           JWT 서명 키 · Claude API 키 (Secrets Manager)
   ├─ dns.ts               api 주소를 로드밸런서에 연결 (Route 53)
   ├─ storage.ts           비공개 S3 버킷
   └─ service.ts           ECS Fargate 서비스, ALB, 마이그레이션 태스크
```

- 다른 패키지와 달리 TypeScript 5.x, CommonJS 로 고정했다. Pulumi 가 프로그램을 자체 ts-node 로 불러오기 때문이다.
- ECS 태스크는 NAT 비용을 아끼려고 public 서브넷에 public IP 로 띄우고, 보안그룹으로 ALB 에서 오는 트래픽만 받는다. RDS 는 인터넷 길이 없는 isolated 서브넷에 있다.
- 앱에는 시크릿으로 `DATABASE_URL`, `JWT_ACCESS_SECRET`, `ANTHROPIC_API_KEY` 가, 일반 값으로 `NODE_ENV`, `API_PORT`, `WEB_ORIGIN`, `GOOGLE_CLIENT_IDS`, `S3_BUCKET`, `AWS_REGION` 이 들어간다. S3 는 키 없이 ECS 태스크 역할로 접근한다.
- `DATABASE_URL` 과 `JWT_ACCESS_SECRET` 은 Pulumi 가 스택마다 만든다. 아래 값은 스택마다 직접 넣는다 (`env/` 파일은 배포에 쓰지 않는다):
  - `pulumi config set googleClientIds <클라이언트 ID>`
  - `pulumi config set androidCertSha256 <앱 서명 키의 SHA-256>`: 초대 링크를 앱으로 연다. 폰이 앱을 설치할 때 확인하므로 서버를 먼저 배포한다
  - `pulumi config set appInstallUrl <주소>`: 초대 안내 페이지의 설치 버튼 (선택)
  - `pulumi config set --secret anthropicApiKey` (명령에 값을 적지 않으면 입력창이 뜬다. 셸 기록에 키가 남지 않는다)
- 메일 발송(Resend)을 쓰는 스택에는 `pulumi config set --secret resendApiKey` 로 키를 넣는다. 앱에 `RESEND_API_KEY` 와 `MAIL_FROM` 으로 들어간다. 키가 없어도 서버는 뜨고 메일 발송만 실패한다. 보내는 도메인(`mail.sumo.ai.kr`)의 레코드는 `infra/shared` 에 있다.
- `DATABASE_URL` 은 `sslmode=no-verify` 다. RDS 는 SSL 접속만 받는데, 인증서 검사까지 하려면 RDS CA 번들을 이미지에 넣어야 한다.

**state 저장 위치.** Pulumi state 는 Pulumi Cloud 가 아니라 팀 공용 S3 버킷(`sumo-ai-pulumi-state-<AWS 계정 ID>`)에 둔다.
두 `Pulumi.yaml` 의 `backend.url` 에 주소가 적혀 있어서 `pulumi login` 은 하지 않아도 되고, `aws login` 만 되어 있으면 된다.
AWS 권한이 곧 Pulumi 권한이다 (버킷 읽기·쓰기, KMS 키 사용). 동시에 `pulumi up` 하면 S3 잠금 파일로 한 명씩만 실행된다.
DB 비밀번호 같은 state 안의 시크릿은 KMS 키(`alias/sumo-ai-pulumi`)로 암호화한다. 배포 이력은 `pulumi stack history` 로 본다.

버킷과 KMS 키는 AWS 계정마다 처음 한 번만 만든다. 스크립트가 두 `Pulumi.yaml` 의 주소를 실제 버킷 이름으로 바꿔 주니 그 변경을 커밋한다.
이 버킷과 키는 지우지 않는다 (지우면 Pulumi 가 무엇을 만들었는지 잊는다).

```bash
bash infra/scripts/bootstrap-state.sh
```

처음 올리기. 스택을 만들 때 시크릿 암호화에 KMS 키를 쓰도록 `--secrets-provider` 를 준다 (스택마다 한 번). 공용 스택을 먼저, 한 번만 올린다:

```bash
cd infra/shared
pulumi stack select shared --create --secrets-provider "awskms://alias/sumo-ai-pulumi?region=ap-northeast-2"
pulumi up                  # ECR, 인증서 요청, DNS 생성. 이후로는 지우지 않는다
pulumi stack output nameServers --json   # 가비아에 등록할 네임서버 4개
```

도메인은 가비아에서 샀고 DNS 는 Route 53 이 맡는다. 처음 한 번만 가비아에서 도메인의 네임서버를 위 4개로 바꾼다. 인증서 검증 레코드는 Pulumi 가 넣는다.

api 주소는 스택 설정의 `apiDomain` 이다 (dev: `dev-api.sumo.ai.kr`, prod: `api.sumo.ai.kr`). `pulumi up` 이 로드밸런서에 연결하므로, dev 를 껐다 켜도 직접 고칠 것이 없다.

인증서가 발급되면(AWS 콘솔 > Certificate Manager 에서 '발급됨') 환경 스택을 올린다. 발급 전에 `certificateArn` 을 넣으면 로드밸런서 배포가 실패한다. 공용 스택은 `organization/sumo-ai-shared/shared` 로 찾는다 (S3 backend 에서는 조직 이름이 항상 `organization`).
다르게 만들었다면 `pulumi config set sharedStack <조직>/<프로젝트>/<스택>` 으로 바꾼다. 아래 명령은 저장소 맨 위 폴더에서 시작한다:

```bash
cd infra
pulumi stack select dev --create --secrets-provider "awskms://alias/sumo-ai-pulumi?region=ap-northeast-2"
pulumi config set certificateArn $(pulumi stack output certificateArn --cwd shared --stack shared)
pulumi preview
pulumi up                  # imageTag 가 없으면 ECS 서비스는 태스크 0개로 만들어진다
pulumi destroy             # 확인이 끝나면 지운다. ECR 과 이미지는 shared 스택에 있어서 남는다
```

이미지 배포 (나중에 CI 로 옮긴다):

```bash
REPO=$(pulumi stack output ecrRepositoryUrl)
TAG=$(git rev-parse --short HEAD)
aws ecr get-login-password | docker login --username AWS --password-stdin ${REPO%%/*}
docker build --platform linux/amd64 -f docker/api.Dockerfile -t $REPO:$TAG .
docker build --platform linux/amd64 -f docker/api.Dockerfile --target migrate -t $REPO:$TAG-migrate .
docker push $REPO:$TAG && docker push $REPO:$TAG-migrate
pulumi config set imageTag $TAG
pulumi up                  # 마이그레이션 태스크 정의와 서비스가 새 이미지로 바뀐다
```

마이그레이션은 서비스 업데이트와 별도로 한 번 실행하는 ECS 태스크다 (`migrateTaskDefinitionArn`, `ecsSubnetIds`, `ecsSecurityGroupId` output 사용):

```bash
aws ecs run-task --cluster $(pulumi stack output ecsClusterName) \
  --task-definition $(pulumi stack output migrateTaskDefinitionArn) --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[$(pulumi stack output ecsSubnetIds --json | jq -r 'join(",")')],securityGroups=[$(pulumi stack output ecsSecurityGroupId)],assignPublicIp=ENABLED}"
```

관리자 계정도 같은 방법으로 만든다. 로컬과 dev 는 같은 값을 쓰고(로컬은 `env/.env.development` 의 `ADMIN_*`), prod 는 다른 값을 쓴다. 저장소가 공개라서 셋 다 시크릿으로 넣는다:

```bash
pulumi config set --secret adminEmail
pulumi config set --secret adminPassword
pulumi config set --secret adminName      # 2~10자, 한글 · 영문 · 숫자
pulumi up
```

그다음 위의 `run-task` 명령에서 `migrateTaskDefinitionArn` 을 `seedAdminTaskDefinitionArn` 으로 바꿔 실행한다. DB 에 테이블이 있어야 하므로 마이그레이션을 먼저 끝낸다. DB 를 비우지 않고, 이미 있는 계정이면 아무것도 바꾸지 않는다 (비밀번호를 바꿔도 반영되지 않는다).

## 아직 비워 둔 것

- 데이터 모델 (`contract.prisma` 는 비어 있다)
- 로그인 / 구글 캘린더 연동
- AI 연동 (API 를 쓸지, 경량 모델을 쓸지)
- 실시간 통신 (웹소켓 등), 채팅
- 푸시 알림
- 폰트 (Pretendard 를 앱에 넣을지)
- 배포 CI (이미지 빌드·푸시, 마이그레이션, `pulumi up`), 도메인·HTTPS / 앱: EAS Build, 스토어 등록
