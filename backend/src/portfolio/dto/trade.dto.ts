import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { Sanitize } from '../../common/transforms/sanitize.transform';

export class CreateTradeDto {
  @ApiProperty({ example: 'PETR4', description: 'Ticker da B3 (presente no catálogo)' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z]{4}\d{1,2}$/, { message: 'Ticker inválido (ex.: PETR4, TAEE11)' })
  ticker: string;

  @ApiProperty({ enum: ['BUY', 'SELL'] })
  @IsIn(['BUY', 'SELL'], { message: 'side deve ser BUY ou SELL' })
  side: 'BUY' | 'SELL';

  @ApiProperty({ example: 100, minimum: 1 })
  @IsInt({ message: 'Quantidade deve ser um número inteiro' })
  @Min(1, { message: 'Quantidade mínima é 1' })
  @Max(10_000_000)
  quantity: number;

  @ApiProperty({ example: 3712, description: 'Preço unitário em CENTAVOS (R$ 37,12 → 3712)' })
  @IsInt({ message: 'priceCents deve ser inteiro (centavos)' })
  @Min(1, { message: 'Preço deve ser maior que zero' })
  @Max(100_000_000)
  priceCents: number;

  @ApiPropertyOptional({ example: 490, description: 'Taxas/corretagem em centavos' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000_000)
  feesCents?: number;

  @ApiProperty({ example: '2026-11-27', description: 'Data do pregão (YYYY-MM-DD)' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data deve estar no formato YYYY-MM-DD' })
  tradedAt: string;

  @ApiPropertyOptional({ example: 'Compra após resultado do 3T', maxLength: 500, description: 'Nota privada — cifrada com AES-256-GCM' })
  @IsOptional()
  @Sanitize()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class TradeDto {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'PETR4' }) ticker: string;
  @ApiProperty({ example: 'Petrobras PN' }) assetName: string;
  @ApiProperty({ enum: ['BUY', 'SELL'] }) side: 'BUY' | 'SELL';
  @ApiProperty() quantity: number;
  @ApiProperty() priceCents: number;
  @ApiProperty() feesCents: number;
  @ApiProperty({ description: 'preço × qtd ± taxas, em centavos' }) totalCents: number;
  @ApiProperty({ example: '2026-11-27' }) tradedAt: string;
  @ApiProperty() hasNote: boolean;
  @ApiPropertyOptional({ description: 'Somente no detalhe (GET /trades/:id)' }) note?: string;
  @ApiProperty() createdAt: Date;
}
