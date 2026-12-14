import {
  asClass,
  asFunction,
  asValue,
  createContainer as createAwilixContainer,
  InjectionMode,
  Lifetime,
  type Resolver,
} from 'awilix';
import { env } from '#common/config/env.ts';
import { Controller, HealthController } from '#controllers';
import { createDb } from '#providers';
import type { Env } from '#common/config/env.ts';
import type { Db } from '#providers';

export interface Cradle {
  // config
  env: Env;

  // providers
  db: Db;

  // repositories

  // services

  // controllers
  healthController: HealthController;
  controller: Controller;
}

export const createContainer = () => {
  const container = createAwilixContainer<Cradle>({
    injectionMode: InjectionMode.PROXY,
    strict: true,
  });

  container.register({
    env: asValue(env),

    // 처음 db를 만드는 상황도 있을 수 있기 때문에 function 구조로 제작.
    db: asFunction(createDb, {
      lifetime: Lifetime.SINGLETON,
    }),

    healthController: asClass(HealthController, {
      lifetime: Lifetime.SINGLETON,
    }),

    controller: asClass(Controller, {
      lifetime: Lifetime.SINGLETON,
    }),
  } satisfies { [k in keyof Cradle]: Resolver<Cradle[k]> });

  return container.cradle;
};
