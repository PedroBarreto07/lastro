import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    await this.$connect();
    // Garante integridade referencial (ON DELETE CASCADE) no SQLite.
    await this.$executeRawUnsafe('PRAGMA foreign_keys = ON;');
    this.logger.log('Conectado ao banco SQLite');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
