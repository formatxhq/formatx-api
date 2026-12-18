import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { parse } from 'yaml';

export const SPEC_PATH = resolve(import.meta.dirname, '../../../spec/swagger/formatx-api-spec.yml');

export function setupSwaggerDocs(app: INestApplication) {
  const spec = parse(readFileSync(SPEC_PATH, 'utf8')) as OpenAPIObject;
  SwaggerModule.setup('docs', app, spec, {
    customSiteTitle: 'FormatX API',
    swaggerOptions: { persistAuthorization: true, displayOperationId: true },
  });
}
