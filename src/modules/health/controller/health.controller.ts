import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { HealthStatus } from '@spec/formatx-api-spec';
import { sql } from 'drizzle-orm';
import { apiException } from '../../../common/filter/api-exception.filter.js';
import { type Database, InjectDb } from '../../database/provider/database.provider.js';

@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(@InjectDb() private readonly db: Database) {}

  @Get()
  async getHealth(): Promise<HealthStatus> {
    try {
      await this.db.execute(sql`select 1`);
    } catch {
      throw apiException({ statusCode: 503, code: 'service_unavailable' });
    }
    return { status: 'ok', database: 'up' };
  }
}
