import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Env } from '../../modules/config/schema/env.schema.js';
import { FILE_TOKEN_HEADER } from '../../modules/files/dto/files.dto.js';
import { ApiExceptionFilter, validationFailed } from '../filter/api-exception.filter.js';
import { setupSwaggerDocs } from './swagger.setup.js';

export function configureApp(app: NestExpressApplication, env: Env) {
  app.useGlobalPipes(new StandardSchemaValidationPipe({ exceptionFactory: validationFailed }));

  app.useGlobalFilters(new ApiExceptionFilter());

  app.enableCors({
    origin: env.CORS_ORIGINS,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', FILE_TOKEN_HEADER],
    exposedHeaders: ['ETag'],
    maxAge: 600,
  });

  app.disable('x-powered-by');
  app.set('trust proxy', true);

  if (env.NODE_ENV !== 'production') setupSwaggerDocs(app);
}
