import { Module } from '@nestjs/common';
import { AlertsModule } from '../alerts/alerts.module';
import { OrdersModule } from '../orders/orders.module';
import { PortfolioModule } from '../portfolio/portfolio.module';
import { WatchlistModule } from '../watchlist/watchlist.module';
import { MarketController } from './market.controller';

/** Endpoints HTTP/SSE de mercado (dependem de carteira e alertas para montar o stream). */
@Module({
  imports: [PortfolioModule, AlertsModule, OrdersModule, WatchlistModule],
  controllers: [MarketController],
})
export class MarketApiModule {}
