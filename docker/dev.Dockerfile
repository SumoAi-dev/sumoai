# 팀원 모두 같은 개발 환경을 쓰기 위한 이미지. 
FROM node:26.7.0-bookworm-slim

ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1
# Node 25 부터 corepack 이 Node 에 같이 들어 있지 않아서 pnpm 을 직접 설치한다.
# 버전은 package.json 의 packageManager 와 맞춘다.
RUN npm install -g pnpm@12.21.0

WORKDIR /repo

# 의존성 목록만 먼저 복사해서 설치한다. 소스만 바뀌면 이 층은 캐시를 그대로 쓴다.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
COPY packages/config/package.json packages/config/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile

# 실제 소스는 docker-compose 에서 볼륨으로 마운트한다.
