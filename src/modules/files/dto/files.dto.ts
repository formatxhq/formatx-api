import type { AcceptedContentType, CreateFileRequest } from '@spec/formatx-api-spec';
import { z } from 'zod';

export const FILE_TOKEN_HEADER = 'x-file-token';

export const ACCEPTED_CONTENT_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/heic',
] as const satisfies readonly AcceptedContentType[];

type MissingContentTypes = Exclude<AcceptedContentType, (typeof ACCEPTED_CONTENT_TYPES)[number]>;
const everyContentTypeListed: [MissingContentTypes] extends [never] ? true : MissingContentTypes = true;
void everyContentTypeListed;

export const createFileRequestSchema = z
  .object({
    name: z.string().min(1).max(1000),
    contentType: z.enum(ACCEPTED_CONTENT_TYPES),
    size: z.number().int().min(1),
  })
  .strict() satisfies z.ZodType<CreateFileRequest>;

export const fileIdParamSchema = z.uuid();
