# api 를 도커로 띄울 때 쓰는 개발 이미지. (client 는 도커로 띄우지 않는다)
FROM node:26.7.0-bookworm-slim

ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH
# Node 25 부터 corepack 이 Node 에 같이 들어 있지 않아서 pnpm 을 직접 설치한다.
# 버전은 package.json 의 packageManager 와 맞춘다.
RUN npm install -g pnpm@12.21.0

WORKDIR /repo

# 의존성 목록만 먼저 복사해서 설치한다. 소스만 바뀌면 이 층은 캐시를 그대로 쓴다.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/client/package.json apps/client/
COPY apps/api/package.json apps/api/
COPY packages/config/package.json packages/config/
COPY packages/shared/package.json packages/shared/
COPY infra/package.json infra/
# api 와 api 가 쓰는 워크스페이스 패키지만 설치한다. (client 의 React Native 의존성은 빼서 이미지를 가볍게)
RUN pnpm install --frozen-lockfile --filter @sumo-ai/api...

# 실제 소스는 docker-compose 에서 볼륨으로 마운트한다.
