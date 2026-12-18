import 'reflect-metadata';
import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './common/setup/configure-app.js';
import { ENV } from './modules/config/config.module.js';
import type { Env } from './modules/config/schema/env.schema.js';

const production = process.env.NODE_ENV === 'production';

if (!production) {
  try {
    process.loadEnvFile('.env');
  } catch {}
}

const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  logger: new ConsoleLogger({ json: production, colors: !production }),
});

const env = app.get<Env>(ENV);
configureApp(app, env);
app.enableShutdownHooks();
await app.listen(env.PORT, '0.0.0.0');

new ConsoleLogger('Bootstrap').log(
  `FormatX API on http://localhost:${env.PORT} (storage: ${env.STORAGE_DRIVER})${production ? '' : ` · docs at /docs`}`,
);
