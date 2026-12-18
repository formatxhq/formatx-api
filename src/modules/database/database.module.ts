import { Global, Inject, Injectable, Logger, Module, type OnApplicationShutdown } from '@nestjs/common';
import { DB, DatabaseConnection, databaseProviders } from './provider/database.provider.js';

@Injectable()
class DatabaseLifecycle implements OnApplicationShutdown {
  private readonly logger = new Logger('Database');

  constructor(@Inject(DatabaseConnection) private readonly connection: DatabaseConnection) {
    this.logger.log(`Connected (${connection.driver})`);
  }

  async onApplicationShutdown() {
    await this.connection.close();
  }
}

@Global()
@Module({
  providers: [...databaseProviders, DatabaseLifecycle],
  exports: [DB, DatabaseConnection],
})
export class DatabaseModule {}
