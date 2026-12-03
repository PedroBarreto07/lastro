import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { Sanitize } from '../../common/transforms/sanitize.transform';

export class PositionDto {
  @ApiProperty({ example: 'WEGE3' }) ticker: string;
  @ApiProperty() name: string;
  @ApiProperty() sector: string;
  @ApiProperty({ enum: ['ACAO', 'FII', 'ETF'] }) type: string;
  @ApiProperty() quantity: number;
  @ApiProperty({ description: 'Preço médio (centavos)' }) avgPriceCents: number;
  @ApiProperty() costCents: number;
  @ApiProperty() priceCents: number;
  @ApiProperty() marketValueCents: number;
  @ApiProperty() unrealizedCents: number;
  @ApiProperty({ example: 12.4 }) unrealizedPct: number;
  @ApiProperty() dayChangeCents: number;
  @ApiProperty() dayChangePct: number;
  @ApiProperty({ description: 'Peso na carteira (10000 = 100%)' }) weightBps: number;
  @ApiProperty({ description: 'Lucro/prejuízo já realizado com o ativo' }) realizedCents: number;
}

export class AllocationDto {
  @ApiProperty() sector: string;
  @ApiProperty() valueCents: number;
  @ApiProperty() weightBps: number;
  @ApiPropertyOptional({ nullable: true }) targetBps: number | null;
}

export class SummaryDto {
  @ApiProperty() totalValueCents: number;
  @ApiProperty() totalCostCents: number;
  @ApiProperty() unrealizedCents: number;
  @ApiProperty() unrealizedPct: number;
  @ApiProperty() realizedCents: number;
  @ApiProperty() dayChangeCents: number;
  @ApiProperty() dayChangePct: number;
  @ApiProperty({ type: [PositionDto] }) positions: PositionDto[];
  @ApiProperty({ type: [AllocationDto] }) allocation: AllocationDto[];
  @ApiProperty({ description: 'Saldo em conta (centavos)' }) cashCents: number;
  @ApiProperty({ description: 'Saldo disponível (em conta − reservado em ordens)' }) availableCents: number;
  @ApiProperty({ description: 'Reservado por ordens de compra abertas' }) reservedCents: number;
  @ApiProperty({ description: 'Patrimônio total: ações + saldo em conta' }) equityCents: number;
  @ApiProperty({ enum: ['simulated', 'yahoo', 'brapi'] }) provider: string;
  @ApiProperty() asOf: string;
}

export class PerformancePointDto {
  @ApiProperty({ example: '2026-11-27' }) day: string;
  @ApiProperty() valueCents: number;
  @ApiProperty({ description: 'Depósitos líquidos (depósitos − saques) até o dia' }) investedCents: number;
}

export class PerformanceDto {
  @ApiProperty({ type: [PerformancePointDto] }) points: PerformancePointDto[];
  @ApiProperty() startValueCents: number;
  @ApiProperty() endValueCents: number;
  @ApiProperty({ description: 'Variação do patrimônio no período descontando aportes' }) gainCents: number;
}

export class TargetDto {
  @ApiProperty({ example: 'Financeiro' })
  @IsString()
  @MaxLength(40)
  sector: string;

  @ApiProperty({ example: 3000, description: 'Meta em basis points (3000 = 30%)' })
  @IsInt()
  @Min(0)
  @Max(10_000)
  targetBps: number;
}

export class UpdateTargetsDto {
  @ApiProperty({ type: [TargetDto], description: 'Soma deve ser 10000 (100%) ou lista vazia para limpar' })
  @IsArray()
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => TargetDto)
  targets: TargetDto[];
}

export class RebalanceRowDto {
  @ApiProperty() sector: string;
  @ApiProperty() currentCents: number;
  @ApiProperty() currentBps: number;
  @ApiProperty() targetBps: number;
  @ApiProperty() afterCents: number;
  @ApiProperty() afterBps: number;
  @ApiProperty() gapCents: number;
  @ApiProperty() suggestedCents: number;
}

export class RebalanceDto {
  @ApiProperty() totalCents: number;
  @ApiProperty() contributionCents: number;
  @ApiProperty({ type: [RebalanceRowDto] }) rows: RebalanceRowDto[];
  @ApiProperty() disclaimer: string;
}

export class ThesisDto {
  @ApiProperty({ example: 'WEGE3' }) ticker: string;
  @ApiProperty() text: string;
  @ApiPropertyOptional({ nullable: true }) updatedAt: Date | null;
}

export class UpdateThesisDto {
  @ApiProperty({ example: 'Exportações crescendo; margem estável. Revisar se ROE < 20%.', maxLength: 4000 })
  @Sanitize()
  @IsString()
  @MaxLength(4000)
  text: string;
}
