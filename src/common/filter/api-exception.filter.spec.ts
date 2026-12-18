import { BadRequestException, NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { z } from 'zod';
import { apiException, toApiError, validationFailed } from './api-exception.filter.js';

describe('toApiError', () => {
  it('passes our own errors through with their fields', () => {
    const error = apiException({ statusCode: 413, code: 'file_too_large', size: 60_000_000, maxSize: 50_000_000 });

    expect(error.getStatus()).toBe(413);
    expect(toApiError(error)).toEqual({
      statusCode: 413,
      code: 'file_too_large',
      size: 60_000_000,
      maxSize: 50_000_000,
    });
  });

  it('never passes a library’s wording through', () => {
    expect(toApiError(new NotFoundException('Cannot GET /nope'))).toEqual({ statusCode: 404, code: 'not_found' });
    expect(toApiError(new BadRequestException('Unexpected token } in JSON'))).toEqual({
      statusCode: 400,
      code: 'validation_failed',
      issues: [],
    });
  });

  it('falls back to request_failed or internal_error for statuses it can’t name', () => {
    expect(toApiError(new PayloadTooLargeException('request entity too large'))).toEqual({
      statusCode: 413,
      code: 'request_failed',
    });
    expect(toApiError(new ThrottlerException())).toEqual({ statusCode: 429, code: 'request_failed' });
  });

  it('hides the details of unexpected failures', () => {
    expect(toApiError(new Error('connection string postgres://secret'))).toEqual({
      statusCode: 500,
      code: 'internal_error',
    });
  });
});

describe('validationFailed', () => {
  const issuesFor = (schema: z.ZodType, value: unknown) => {
    const result = schema['~standard'].validate(value);
    if (result instanceof Promise || !result.issues) throw new Error('expected a synchronous failure');
    return toApiError(validationFailed(result.issues));
  };

  it('names each field and what is wrong with it, without Zod’s wording', () => {
    const schema = z.object({ contentType: z.enum(['application/pdf']), size: z.number().min(1) }).strict();

    expect(issuesFor(schema, { contentType: 'text/html', size: 0, owner: 'someone' })).toEqual({
      statusCode: 400,
      code: 'validation_failed',
      issues: [
        { field: 'contentType', rule: 'invalid_value' },
        { field: 'size', rule: 'too_small' },
        { field: 'owner', rule: 'unrecognized_keys' },
      ],
    });
  });

  it('leaves out the field when the whole value is wrong', () => {
    expect(issuesFor(z.uuid(), 'not-a-uuid')).toMatchObject({ issues: [{ rule: 'invalid_format' }] });
  });
});
