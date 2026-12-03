import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { dayKey, todayB3 } from '../common/dates';
import { MarketService } from '../market/market.service';

class HealthDto {
  @ApiProperty({ example: 'ok' }) status: 'ok';
  @ApiProperty() now: string;
  @ApiProperty({ example: '2026-11-30', description: 'Dia atual no fuso da B3' }) today: string;
  @ApiProperty({ enum: ['simulated', 'yahoo', 'brapi'] }) marketProvider: string;
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly market: MarketService) {}

  @Get()
  @ApiOperation({ summary: 'Status da API, data do pregão e provedor de cotações' })
  @ApiOkResponse({ type: HealthDto })
  check(): HealthDto {
    return {
      status: 'ok',
      now: new Date().toISOString(),
      today: dayKey(todayB3()),
      marketProvider: this.market.providerName,
    };
  }
}
