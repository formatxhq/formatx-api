import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { detectContentType, InjectDisk, StorageDisk, StorageFileNotFoundError } from '@nestjs/storage';
import type {
  AcceptedContentType,
  CreateFileRequest,
  CreateFileResponse,
  DownloadLink,
  FileView,
} from '@spec/formatx-api-spec';
import { and, eq, isNull } from 'drizzle-orm';
import { apiException } from '../../../common/filter/api-exception.filter.js';
import { InjectEnv } from '../../config/config.module.js';
import type { Env } from '../../config/schema/env.schema.js';
import { type Database, InjectDb } from '../../database/provider/database.provider.js';
import { type FileRow, files } from '../../database/schema/database.schema.js';
import { toFileView } from '../mapper/file-view.mapper.js';
import { sanitizeFileName } from '../util/file-name.util.js';
import { createFileToken, fileTokenMatches, hashFileToken } from '../util/file-token.util.js';
import { FileDeleterService } from './file-deleter.service.js';

const UPLOAD_LINK_LIFETIME = '15m';
const DOWNLOAD_LINK_LIFETIME_MS = 5 * 60_000;
const BYTES_TO_SNIFF = 16;

@Injectable()
export class FilesService {
  constructor(
    @InjectDb() private readonly db: Database,
    @InjectDisk() private readonly disk: StorageDisk,
    @InjectEnv() private readonly env: Env,
    private readonly fileDeleter: FileDeleterService,
  ) {}

  async create(request: CreateFileRequest): Promise<CreateFileResponse> {
    this.assertSizeAllowed(request.size);

    const id = randomUUID();
    const token = createFileToken();
    const [row] = await this.db
      .insert(files)
      .values({
        id,
        tokenHash: hashFileToken(token),
        storageKey: `anon/${id}`,
        name: sanitizeFileName(request.name),
        contentType: request.contentType,
        sizeBytes: request.size,
        expiresAt: new Date(Date.now() + this.env.ANON_FILE_TTL_SECONDS * 1000),
      })
      .returning();

    const upload = await this.disk.signedUpload(row.storageKey, {
      contentType: request.contentType,
      contentLength: request.size,
      expiresIn: UPLOAD_LINK_LIFETIME,
    });

    return {
      file: toFileView(row),
      token,
      upload: { url: upload.url, method: 'PUT', headers: upload.headers, expiresAt: upload.expiresAt.toISOString() },
    };
  }

  async complete(id: string, token: string | undefined): Promise<FileView> {
    const row = await this.findOwnedFile(id, token);
    if (row.status === 'ready') return toFileView(row);

    await this.assertUploadedWithDeclaredSize(row);
    await this.assertBytesMatchDeclaredType(row);

    const [ready] = await this.db.update(files).set({ status: 'ready' }).where(eq(files.id, row.id)).returning();
    return toFileView(ready);
  }

  async get(id: string, token: string | undefined): Promise<FileView> {
    return toFileView(await this.findOwnedFile(id, token));
  }

  async download(id: string, token: string | undefined): Promise<DownloadLink> {
    const row = await this.findOwnedFile(id, token);
    if (row.status !== 'ready') throw apiException({ statusCode: 409, code: 'not_ready' });

    const url = await this.disk.signedUrl(row.storageKey, {
      expiresIn: DOWNLOAD_LINK_LIFETIME_MS,
      filename: row.name,
      disposition: 'attachment',
    });
    return { url, expiresAt: new Date(Date.now() + DOWNLOAD_LINK_LIFETIME_MS).toISOString() };
  }

  async remove(id: string, token: string | undefined): Promise<void> {
    await this.fileDeleter.deleteFiles([await this.findOwnedFile(id, token)], 'user_request');
  }

  private async findOwnedFile(id: string, token: string | undefined): Promise<FileRow> {
    const [row] = await this.db
      .select()
      .from(files)
      .where(and(eq(files.id, id), isNull(files.deletedAt)))
      .limit(1);

    if (!row || !fileTokenMatches(token, row.tokenHash)) {
      throw apiException({ statusCode: 404, code: 'file_not_found' });
    }
    return row;
  }

  private assertSizeAllowed(size: number) {
    if (size <= this.env.MAX_UPLOAD_BYTES) return;
    throw apiException({ statusCode: 413, code: 'file_too_large', size, maxSize: this.env.MAX_UPLOAD_BYTES });
  }

  private async assertUploadedWithDeclaredSize(row: FileRow) {
    const stored = await this.disk.stat(row.storageKey).catch((error: unknown) => {
      if (error instanceof StorageFileNotFoundError) {
        throw apiException({ statusCode: 409, code: 'upload_missing' });
      }
      throw error;
    });

    if (stored.size !== row.sizeBytes) {
      await this.fileDeleter.deleteFiles([row], 'rejected');
      throw apiException({
        statusCode: 422,
        code: 'size_mismatch',
        declaredSize: row.sizeBytes,
        uploadedSize: stored.size,
      });
    }
  }

  private async assertBytesMatchDeclaredType(row: FileRow) {
    const detected = detectContentType(await this.readFirstBytes(row.storageKey));
    if (detected === row.contentType) return;

    await this.fileDeleter.deleteFiles([row], 'rejected');
    throw apiException({
      statusCode: 422,
      code: 'content_mismatch',
      declaredType: row.contentType as AcceptedContentType,
      detectedType: detected ?? null,
    });
  }

  private async readFirstBytes(storageKey: string): Promise<Uint8Array> {
    const { body } = await this.disk.get(storageKey, { range: { start: 0, end: BYTES_TO_SNIFF - 1 } });
    const chunks: Buffer[] = [];
    for await (const chunk of body) chunks.push(Buffer.from(chunk as Uint8Array));
    return Buffer.concat(chunks);
  }
}
