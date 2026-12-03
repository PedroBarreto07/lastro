import { ApiProperty } from '@nestjs/swagger';

export class BucketDto {
  @ApiProperty({ description: 'Resultado líquido do mês (negativo = prejuízo)' }) resultCents: number;
  @ApiProperty({ description: 'Prejuízo acumulado antes do mês' }) carryInCents: number;
  @ApiProperty() compensatedCents: number;
  @ApiProperty({ description: 'Base de cálculo após compensação' }) baseCents: number;
  @ApiProperty() taxCents: number;
  @ApiProperty({ description: 'Prejuízo a compensar depois do mês' }) carryOutCents: number;
}

export class BucketsDto {
  @ApiProperty({ type: BucketDto, description: 'Operações comuns (ações e ETFs) — 15%' }) common: BucketDto;
  @ApiProperty({ type: BucketDto, description: 'Day trade — 20%' }) day: BucketDto;
  @ApiProperty({ type: BucketDto, description: 'Fundos imobiliários — 20%' }) fii: BucketDto;
}

export class MonthTaxDto {
  @ApiProperty({ example: '2026-03' }) month: string;
  @ApiProperty({ description: 'Vendas de ações em operações comuns (regra dos R$ 20 mil)' }) stockSwingSalesCents: number;
  @ApiProperty() totalSalesCents: number;
  @ApiProperty() exempt: boolean;
  @ApiProperty() exemptGainCents: number;
  @ApiProperty({ type: BucketsDto }) buckets: BucketsDto;
  @ApiProperty() grossTaxCents: number;
  @ApiProperty({ description: 'Imposto < R$ 10 trazido de meses anteriores' }) deferredInCents: number;
  @ApiProperty() taxDueCents: number;
  @ApiProperty({ description: 'Valor do DARF (0 se abaixo de R$ 10)' }) darfCents: number;
  @ApiProperty() deferredOutCents: number;
  @ApiProperty({ nullable: true, example: '2026-04-30' }) dueDate: string | null;
  @ApiProperty({ enum: ['DARF', 'BELOW_MINIMUM', 'EXEMPT', 'LOSS', 'NO_TAX'] }) status: string;
}

export class CarryDto {
  @ApiProperty() common: number;
  @ApiProperty() day: number;
  @ApiProperty() fii: number;
}

export class TaxTotalsDto {
  @ApiProperty() salesCents: number;
  @ApiProperty() exemptGainCents: number;
  @ApiProperty() darfCents: number;
}

export class TaxReportDto {
  @ApiProperty({ example: 2026 }) year: number;
  @ApiProperty({ type: [Number] }) availableYears: number[];
  @ApiProperty({ example: '6015' }) darfCode: string;
  @ApiProperty({ type: [MonthTaxDto] }) months: MonthTaxDto[];
  @ApiProperty({ type: CarryDto }) carryAtStart: CarryDto;
  @ApiProperty({ type: CarryDto }) carryAtEnd: CarryDto;
  @ApiProperty({ type: TaxTotalsDto }) totals: TaxTotalsDto;
  @ApiProperty() disclaimer: string;
}
