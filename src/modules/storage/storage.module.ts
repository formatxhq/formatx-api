import { Module } from '@nestjs/common';
import { StorageModule as NestStorageModule } from '@nestjs/storage';
import { ENV } from '../config/config.module.js';
import type { Env } from '../config/schema/env.schema.js';
import { createStorageOptions } from './config/storage.config.js';
import { SignedUrlController } from './controller/signed-url.controller.js';

@Module({
  imports: [
    NestStorageModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => createStorageOptions(env),
    }),
  ],
  controllers: [SignedUrlController],
})
export class StorageModule {}
