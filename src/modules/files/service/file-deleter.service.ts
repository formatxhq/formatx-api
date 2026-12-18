import { Injectable } from '@nestjs/common';
import { InjectDisk, StorageDisk } from '@nestjs/storage';
import { inArray } from 'drizzle-orm';
import { type Database, InjectDb } from '../../database/provider/database.provider.js';
import { type DeletionReason, deletionLog, files } from '../../database/schema/database.schema.js';

export interface DeletableFile {
  id: string;
  storageKey: string;
}

@Injectable()
export class FileDeleterService {
  constructor(
    @InjectDb() private readonly db: Database,
    @InjectDisk() private readonly disk: StorageDisk,
  ) {}

  async deleteFiles(filesToDelete: readonly DeletableFile[], reason: DeletionReason, now = new Date()) {
    if (filesToDelete.length === 0) return 0;

    await this.disk.delete(filesToDelete.map((file) => file.storageKey));

    const ids = filesToDelete.map((file) => file.id);
    await this.db.transaction(async (tx) => {
      await tx
        .update(files)
        .set({ status: 'deleted', deletedAt: now, name: '', tokenHash: '' })
        .where(inArray(files.id, ids));
      await tx.insert(deletionLog).values(ids.map((fileId) => ({ fileId, reason, deletedAt: now })));
    });

    return filesToDelete.length;
  }
}
