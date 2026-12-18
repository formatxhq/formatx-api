import { sql } from 'drizzle-orm';
import { bigserial, index, integer, jsonb, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const timestampColumn = (name: string) => timestamp(name, { withTimezone: true });

export const fileStatus = pgEnum('file_status', ['pending', 'ready', 'deleted']);
export const fileRole = pgEnum('file_role', ['input', 'output']);
export const jobStatus = pgEnum('job_status', ['queued', 'running', 'succeeded', 'failed']);
export const deletionReason = pgEnum('deletion_reason', ['expired', 'user_request', 'rejected']);

export const files = pgTable(
  'files',
  {
    id: uuid('id').primaryKey(),
    tokenHash: text('token_hash').notNull(),
    storageKey: text('storage_key').notNull().unique(),
    name: text('name').notNull(),
    contentType: text('content_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    role: fileRole('role').notNull().default('input'),
    status: fileStatus('status').notNull().default('pending'),
    createdAt: timestampColumn('created_at').notNull().defaultNow(),
    expiresAt: timestampColumn('expires_at'),
    deletedAt: timestampColumn('deleted_at'),
  },
  (table) => [
    index('files_live_expiry_idx')
      .on(table.expiresAt)
      .where(sql`${table.deletedAt} is null`),
  ],
);

export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').primaryKey(),
    tokenHash: text('token_hash').notNull(),
    tool: text('tool').notNull(),
    status: jobStatus('status').notNull().default('queued'),
    options: jsonb('options')
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    inputFileIds: uuid('input_file_ids').array().notNull(),
    outputFileId: uuid('output_file_id').references(() => files.id),
    errorCode: text('error_code'),
    createdAt: timestampColumn('created_at').notNull().defaultNow(),
    startedAt: timestampColumn('started_at'),
    finishedAt: timestampColumn('finished_at'),
    expiresAt: timestampColumn('expires_at'),
  },
  (table) => [index('jobs_expiry_idx').on(table.expiresAt)],
);

export const deletionLog = pgTable('deletion_log', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  fileId: uuid('file_id')
    .notNull()
    .references(() => files.id),
  reason: deletionReason('reason').notNull(),
  deletedAt: timestampColumn('deleted_at').notNull().defaultNow(),
});

export type FileRow = typeof files.$inferSelect;
export type JobRow = typeof jobs.$inferSelect;
export type DeletionReason = (typeof deletionReason.enumValues)[number];
