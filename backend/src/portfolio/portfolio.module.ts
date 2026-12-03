import { Module } from '@nestjs/common';
import { PortfolioController, TradesController } from './portfolio.controller';
import { PortfolioService } from './portfolio.service';
import { ThesesService } from './theses.service';
import { TradesService } from './trades.service';

@Module({
  controllers: [PortfolioController, TradesController],
  providers: [PortfolioService, TradesService, ThesesService],
  exports: [PortfolioService, TradesService],
})
export class PortfolioModule {}
