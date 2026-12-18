import { Global, Inject, Module } from '@nestjs/common';
import { loadEnv } from './schema/env.schema.js';

export const ENV = Symbol('ENV');

export const InjectEnv = () => Inject(ENV);

@Global()
@Module({
  providers: [{ provide: ENV, useFactory: () => loadEnv(process.env) }],
  exports: [ENV],
})
export class ConfigModule {}
