import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module.js';
import { CleanupController } from './controller/cleanup.controller.js';
import { InternalGuard } from './guard/internal.guard.js';
import { CleanupService } from './service/cleanup.service.js';

@Module({
  imports: [FilesModule],
  controllers: [CleanupController],
  providers: [CleanupService, InternalGuard],
  exports: [CleanupService],
})
export class CleanupModule {}
