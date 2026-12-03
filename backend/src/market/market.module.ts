import { Global, Module } from '@nestjs/common';
import { AssetsService } from './assets.service';
import { MarketService } from './market.service';

/** Dados de mercado e catálogo — compartilhados por carteira, alertas e IR. */
@Global()
@Module({
  providers: [MarketService, AssetsService],
  exports: [MarketService, AssetsService],
})
export class MarketModule {}
