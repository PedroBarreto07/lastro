import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { Sanitize } from '../../common/transforms/sanitize.transform';

export class PlaceOrderDto {
  @ApiProperty({ example: 'PETR4', description: 'Ticker de qualquer ativo listado na B3' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9]{4}\d{1,2}$/, { message: 'Ticker inválido (ex.: PETR4, TAEE11)' })
  ticker: string;

  @ApiProperty({ enum: ['BUY', 'SELL'] })
  @IsIn(['BUY', 'SELL'], { message: 'side deve ser BUY ou SELL' })
  side: 'BUY' | 'SELL';

  @ApiProperty({ enum: ['MARKET', 'LIMIT'], description: 'A mercado (executa já) ou limitada (executa ao atingir o preço)' })
  @IsIn(['MARKET', 'LIMIT'], { message: 'type deve ser MARKET ou LIMIT' })
  type: 'MARKET' | 'LIMIT';

  @ApiProperty({ example: 100, minimum: 1 })
  @IsInt({ message: 'Quantidade deve ser um número inteiro' })
  @Min(1, { message: 'Quantidade mínima é 1' })
  @Max(1_000_000, { message: 'Quantidade máxima por ordem é 1.000.000' })
  quantity: number;

  @ApiPropertyOptional({ example: 4150, description: 'Preço limite em CENTAVOS (obrigatório na ordem limitada)' })
  @ValidateIf((o: PlaceOrderDto) => o.type === 'LIMIT')
  @IsInt({ message: 'Informe o preço limite em centavos' })
  @Min(1, { message: 'Preço limite deve ser maior que zero' })
  @Max(100_000_000)
  limitPriceCents?: number;

  @ApiPropertyOptional({ maxLength: 500, description: 'Nota privada da operação — cifrada com AES-256-GCM' })
  @IsOptional()
  @Sanitize()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class OrderDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'PETR4' }) ticker: string;
  @ApiProperty() assetName: string;
  @ApiProperty({ enum: ['BUY', 'SELL'] }) side: 'BUY' | 'SELL';
  @ApiProperty({ enum: ['MARKET', 'LIMIT'] }) type: 'MARKET' | 'LIMIT';
  @ApiProperty() quantity: number;
  @ApiPropertyOptional() limitPriceCents: number | null;
  @ApiProperty({ enum: ['PENDING', 'FILLED', 'CANCELLED', 'REJECTED'] }) status: 'PENDING' | 'FILLED' | 'CANCELLED' | 'REJECTED';
  @ApiPropertyOptional() filledPriceCents: number | null;
  @ApiProperty() feesCents: number;
  @ApiProperty({ description: 'Executada: valor ± taxas. Aberta: estimativa pelo preço limite.' }) totalCents: number;
  @ApiPropertyOptional() rejectReason: string | null;
  @ApiPropertyOptional({ description: 'Operação gerada (quando executada)' }) tradeId: string | null;
  @ApiProperty() createdAt: Date;
  @ApiPropertyOptional() filledAt: Date | null;
}
