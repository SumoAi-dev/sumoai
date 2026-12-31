# api 운영 이미지. ECS 에서 돈다. (개발용은 dev.Dockerfile)
#
#   런타임:       docker build -f docker/api.Dockerfile -t <repo>:<tag> .
#   마이그레이션: docker build -f docker/api.Dockerfile --target migrate -t <repo>:<tag>-migrate .
#
# ECS(Fargate)는 기본이 linux/amd64 이다. Apple Silicon 에서 직접 빌드할 때는 --platform linux/amd64 를 붙인다.

FROM node:26.7.0-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH
# 버전은 package.json 의 packageManager 와 맞춘다.
RUN npm install -g pnpm@12.21.0
WORKDIR /repo
# 의존성 목록만 먼저 복사한다. 소스만 바뀌면 설치 층은 캐시를 그대로 쓴다.
# lockfile 이 모든 워크스페이스를 담고 있어서 설치하지 않는 패키지의 package.json 도 같이 복사한다.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/client/package.json apps/client/
COPY apps/api/package.json apps/api/
COPY packages/config/package.json packages/config/
COPY packages/shared/package.json packages/shared/
COPY infra/package.json infra/

# --- 빌드: api 와 api 가 쓰는 워크스페이스 패키지만 설치하고 tsdown 으로 묶는다 ---
FROM base AS build
RUN pnpm install --frozen-lockfile --filter @sumo-ai/api...
COPY . .
RUN pnpm --filter @sumo-ai/api build

# --- 마이그레이션: prisma CLI(devDependency)와 contract 소스가 필요해서 빌드 단계를 그대로 쓴다 ---
# ECS 에서 한 번 돌고 끝나는 태스크로 실행한다. DATABASE_URL 은 ECS 가 시크릿으로 넣어 준다.
FROM build AS migrate
ENV NODE_ENV=production
CMD ["pnpm", "--filter", "@sumo-ai/api", "db:update"]

# --- 런타임 (기본 타깃): 운영 의존성과 빌드 결과물만 담는다 ---
FROM base AS runtime
ENV NODE_ENV=production
RUN pnpm install --frozen-lockfile --prod --filter @sumo-ai/api...
COPY --from=build /repo/apps/api/dist apps/api/dist
WORKDIR /repo/apps/api
USER node
EXPOSE 4000
# 신호 전달은 ECS task definition 의 initProcessEnabled 가 맡는다 (docker-compose 의 init: true 와 같은 역할).
CMD ["node", "dist/main.mjs"]
