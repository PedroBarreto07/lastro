import { Module } from '@nestjs/common';
import { PortfolioModule } from '../portfolio/portfolio.module';
import { TaxController } from './tax.controller';
import { TaxService } from './tax.service';

@Module({
  imports: [PortfolioModule],
  controllers: [TaxController],
  providers: [TaxService],
})
export class TaxModule {}
