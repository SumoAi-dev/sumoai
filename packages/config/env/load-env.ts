import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

// 모노레포 루트의 env/ 폴더에서 환경변수 파일을 읽는다. (Next.js, Vite 와 같은 순서)
//   .env.{mode}.local → .env.local → .env.{mode} → .env
// 먼저 읽은 값이 우선이고, 이미 들어와 있는 환경변수(도커, 배포 환경)는 덮어쓰지 않는다.
export function loadEnv(mode = process.env['NODE_ENV'] ?? 'development') {
  const dir = findEnvDir();
  if (!dir) return;

  for (const name of [`.env.${mode}.local`, '.env.local', `.env.${mode}`, '.env']) {
    const file = join(dir, name);
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

// 실행 위치(apps/api, apps/client 등)에서 위로 올라가며 pnpm-workspace.yaml 이 있는 루트를 찾는다.
function findEnvDir() {
  let dir = process.cwd();
  while (true) {
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return join(dir, 'env');
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}
