import type { AcceptedContentType, FileView } from '@spec/formatx-api-spec';
import type { FileRow } from '../../database/schema/database.schema.js';

export function toFileView(row: FileRow): FileView {
  return {
    id: row.id,
    name: row.name,
    contentType: row.contentType as AcceptedContentType,
    size: row.sizeBytes,
    status: row.status === 'ready' ? 'ready' : 'pending',
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt?.toISOString() ?? null,
  };
}
