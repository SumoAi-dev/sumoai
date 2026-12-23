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
import { AiController, Controller, HealthController } from '#controllers';
import { createAnthropic, createDb } from '#providers';
import { AiService } from '#services';
import type { Env } from '#common/config/env.ts';
import type { AnthropicClient, Db } from '#providers';

export interface Cradle {
  // config
  env: Env;

  // providers
  db: Db;
  anthropic: AnthropicClient;

  // repositories

  // services
  aiService: AiService;

  // controllers
  healthController: HealthController;
  aiController: AiController;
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

    anthropic: asFunction(createAnthropic, {
      lifetime: Lifetime.SINGLETON,
    }),

    aiService: asClass(AiService, {
      lifetime: Lifetime.SINGLETON,
    }),

    healthController: asClass(HealthController, {
      lifetime: Lifetime.SINGLETON,
    }),

    aiController: asClass(AiController, {
      lifetime: Lifetime.SINGLETON,
    }),

    controller: asClass(Controller, {
      lifetime: Lifetime.SINGLETON,
    }),
  } satisfies { [k in keyof Cradle]: Resolver<Cradle[k]> });

  return container.cradle;
};
