import { randomBytes } from 'node:crypto';
import { z } from 'zod';

const booleanFlag = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional();

const commaSeparatedList = z.string().transform((value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
);

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(8080),
    PUBLIC_API_URL: z.url().default('http://localhost:8080'),
    CORS_ORIGINS: commaSeparatedList.default(['http://localhost:4200']),

    DATABASE_URL: z.string().min(1).optional(),
    PGLITE_DIR: z.string().min(1).optional(),
    DB_MIGRATE_ON_START: booleanFlag,

    STORAGE_DRIVER: z.enum(['s3', 'local', 'memory']).default('local'),
    STORAGE_LOCAL_ROOT: z.string().min(1).default('.data/files'),
    STORAGE_SIGNING_KEY: z.string().min(32).optional(),
    S3_ENDPOINT: z.url().optional(),
    S3_REGION: z.string().min(1).default('auto'),
    S3_BUCKET: z.string().min(1).optional(),
    S3_ACCESS_KEY_ID: z.string().min(1).optional(),
    S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
    S3_FORCE_PATH_STYLE: booleanFlag,

    ANON_FILE_TTL_SECONDS: z.coerce.number().int().min(60).default(3600),
    MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(50_000_000),

    INTERNAL_SECRET: z.string().min(32).optional(),
    CLEANUP_INTERVAL_SECONDS: z.coerce.number().int().min(10).optional(),
  })
  .superRefine((env, ctx) => {
    const required = (key: keyof typeof env, when: string) => {
      if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: `required ${when}` });
    };

    if (env.NODE_ENV === 'production') {
      required('DATABASE_URL', 'in production');
      required('INTERNAL_SECRET', 'in production');
      if (env.STORAGE_DRIVER !== 's3') {
        ctx.addIssue({ code: 'custom', path: ['STORAGE_DRIVER'], message: 'must be s3 in production' });
      }
    }
    if (env.STORAGE_DRIVER === 's3') {
      required('S3_BUCKET', 'when STORAGE_DRIVER is s3');
      required('S3_ENDPOINT', 'when STORAGE_DRIVER is s3');
    }
  });

export type Env = z.output<typeof envSchema> & { STORAGE_SIGNING_KEY: string };

export function loadEnv(raw: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid environment:\n${problems.join('\n')}`);
  }

  const signingKey = result.data.STORAGE_SIGNING_KEY ?? randomBytes(32).toString('hex');
  return { ...result.data, STORAGE_SIGNING_KEY: signingKey };
}
