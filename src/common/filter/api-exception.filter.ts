import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ApiError, SimpleError, ValidationIssue } from '@spec/formatx-api-spec';
import type { Response } from 'express';

export function apiException(error: ApiError): HttpException {
  return new HttpException(error, error.statusCode);
}

interface SchemaIssue {
  readonly path?: readonly (PropertyKey | { readonly key: PropertyKey })[];
  readonly code?: unknown;
  readonly keys?: unknown;
}

export function validationFailed(issues: readonly SchemaIssue[]): HttpException {
  return apiException({ statusCode: 400, code: 'validation_failed', issues: issues.flatMap(toValidationIssues) });
}

function toValidationIssues(issue: SchemaIssue): ValidationIssue[] {
  const rule = typeof issue.code === 'string' ? issue.code : 'invalid';
  const path = (issue.path ?? []).map((segment) => String(typeof segment === 'object' ? segment.key : segment));
  if (Array.isArray(issue.keys)) return issue.keys.map((key) => withField([...path, String(key)], rule));
  return [withField(path, rule)];
}

const withField = (path: string[], rule: string): ValidationIssue =>
  path.length ? { field: path.join('.'), rule } : { rule };

const CODE_BY_STATUS: Partial<Record<number, SimpleError['code']>> = {
  [HttpStatus.UNAUTHORIZED]: 'unauthorized',
  [HttpStatus.FORBIDDEN]: 'forbidden',
  [HttpStatus.NOT_FOUND]: 'not_found',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'service_unavailable',
};

export function toApiError(exception: unknown): ApiError {
  if (!(exception instanceof HttpException)) return { statusCode: 500, code: 'internal_error' };

  const body = exception.getResponse();
  if (isApiError(body)) return body;

  const statusCode = exception.getStatus();
  if (statusCode === HttpStatus.BAD_REQUEST) return { statusCode, code: 'validation_failed', issues: [] };
  return { statusCode, code: CODE_BY_STATUS[statusCode] ?? (statusCode >= 500 ? 'internal_error' : 'request_failed') };
}

function isApiError(body: unknown): body is ApiError {
  return typeof body === 'object' && body !== null && typeof (body as { code?: unknown }).code === 'string';
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(exception: unknown, host: ArgumentsHost) {
    const error = toApiError(exception);
    if (!(exception instanceof HttpException)) this.logger.error(exception);
    host.switchToHttp().getResponse<Response>().status(error.statusCode).json(error);
  }
}
