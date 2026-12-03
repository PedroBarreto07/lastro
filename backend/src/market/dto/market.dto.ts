import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AssetDto {
  @ApiProperty({ example: 'PETR4' }) ticker: string;
  @ApiProperty({ example: 'Petrobras PN' }) name: string;
  @ApiProperty({ example: 'Energia' }) sector: string;
  @ApiProperty({ enum: ['ACAO', 'FII', 'ETF'] }) type: string;
}

export class QuoteDto {
  @ApiProperty({ example: 'PETR4' }) ticker: string;
  @ApiProperty({ example: 3712, description: 'Preço atual em centavos' }) priceCents: number;
  @ApiProperty({ example: 3650 }) prevCloseCents: number;
  @ApiProperty({ example: 62 }) changeCents: number;
  @ApiProperty({ example: 1.7, description: 'Variação % no dia' }) changePct: number;
  @ApiProperty() updatedAt: string;
  @ApiProperty({ enum: ['SIMULATED', 'BRAPI', 'YAHOO', 'SIMULATED_FALLBACK', 'STALE'] }) source: string;
}

export class DailyCloseDto {
  @ApiProperty({ example: '2026-11-27' }) day: string;
  @ApiProperty({ example: 3650 }) closeCents: number;
}

export class AssetStatsDto {
  @ApiPropertyOptional({ nullable: true }) openCents: number | null;
  @ApiPropertyOptional({ nullable: true }) dayHighCents: number | null;
  @ApiPropertyOptional({ nullable: true }) dayLowCents: number | null;
  @ApiProperty() volume: number;
  @ApiPropertyOptional({ nullable: true }) week52HighCents: number | null;
  @ApiPropertyOptional({ nullable: true }) week52LowCents: number | null;
  @ApiPropertyOptional({ nullable: true, example: '2000-01-03', description: 'Primeiro pregão com dados' })
  firstTradeDay: string | null;
}

export class AssetDetailDto extends AssetDto {
  @ApiProperty({ type: QuoteDto }) quote: QuoteDto;
  @ApiPropertyOptional({ type: [DailyCloseDto] }) history?: DailyCloseDto[];
  @ApiProperty({ type: AssetStatsDto }) stats: AssetStatsDto;
}

export class CandleDto {
  @ApiProperty({ description: 'Início do candle (segundos Unix)' }) t: number;
  @ApiProperty() o: number;
  @ApiProperty() h: number;
  @ApiProperty() l: number;
  @ApiProperty() c: number;
  @ApiProperty() v: number;
}

export class CandleSeriesDto {
  @ApiProperty() ticker: string;
  @ApiProperty() range: string;
  @ApiProperty({ example: '1d' }) interval: string;
  @ApiProperty() intraday: boolean;
  @ApiPropertyOptional({ nullable: true }) firstTradeDay: string | null;
  @ApiProperty({ type: [CandleDto] }) candles: CandleDto[];
}

export class IndexInfoDto {
  @ApiProperty({ example: 'IBOV' }) ticker: string;
  @ApiProperty({ example: 'Ibovespa' }) name: string;
  @ApiProperty({ enum: ['pts', 'BRL'] }) unit: string;
}

export class MarketInfoDto {
  @ApiProperty({ enum: ['simulated', 'yahoo', 'brapi'] }) provider: string;
  @ApiProperty({ example: 15000 }) tickMs: number;
  @ApiProperty({ description: 'Busca e negocia qualquer ativo da B3' }) openUniverse: boolean;
  @ApiProperty({ type: [IndexInfoDto] }) indexes: IndexInfoDto[];
}

export class MoverDto extends QuoteDto {
  @ApiProperty() name: string;
}

export class IndexQuoteDto extends IndexInfoDto {
  @ApiPropertyOptional({ type: QuoteDto, nullable: true }) quote: QuoteDto | null;
}

export class MoversDto {
  @ApiProperty({ type: [MoverDto] }) gainers: MoverDto[];
  @ApiProperty({ type: [MoverDto] }) losers: MoverDto[];
  @ApiProperty({ type: [IndexQuoteDto] }) indexes: IndexQuoteDto[];
  @ApiProperty() universeSize: number;
  @ApiProperty() asOf: string;
}
