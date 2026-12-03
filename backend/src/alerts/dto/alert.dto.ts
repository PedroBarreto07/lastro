import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsInt, Matches, Max, Min } from 'class-validator';

export class CreateAlertDto {
  @ApiProperty({ example: 'VALE3' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z]{4}\d{1,2}$/, { message: 'Ticker inválido' })
  ticker: string;

  @ApiProperty({ enum: ['ABOVE', 'BELOW'], description: 'ABOVE = avisar quando subir até; BELOW = quando cair até' })
  @IsIn(['ABOVE', 'BELOW'])
  direction: 'ABOVE' | 'BELOW';

  @ApiProperty({ example: 6500, description: 'Preço-alvo em centavos' })
  @IsInt()
  @Min(1)
  @Max(100_000_000)
  targetCents: number;
}

export class AlertDto {
  @ApiProperty() id: string;
  @ApiProperty() ticker: string;
  @ApiProperty() assetName: string;
  @ApiProperty({ enum: ['ABOVE', 'BELOW'] }) direction: 'ABOVE' | 'BELOW';
  @ApiProperty() targetCents: number;
  @ApiProperty() active: boolean;
  @ApiPropertyOptional({ nullable: true }) triggeredAt: Date | null;
  @ApiPropertyOptional({ nullable: true }) triggeredPriceCents: number | null;
  @ApiProperty() createdAt: Date;
}
