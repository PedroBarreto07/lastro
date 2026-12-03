import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export const MAX_MOVEMENT_CENTS = 100_000_000; // R$ 1 milhão por movimentação

export class MovementDto {
  @ApiProperty({ example: 500_000, description: 'Valor em CENTAVOS (R$ 5.000,00 → 500000)' })
  @IsInt({ message: 'O valor deve ser inteiro (centavos)' })
  @Min(100, { message: 'O valor mínimo é R$ 1,00' })
  @Max(MAX_MOVEMENT_CENTS, { message: 'O valor máximo por movimentação é R$ 1.000.000,00' })
  amountCents: number;
}

export class BalanceDto {
  @ApiProperty({ description: 'Saldo em conta (já liquidado)' }) cashCents: number;
  @ApiProperty({ description: 'Reservado por ordens de compra abertas' }) reservedCents: number;
  @ApiProperty({ description: 'Disponível para operar ou sacar' }) availableCents: number;
  @ApiProperty() depositedCents: number;
  @ApiProperty() withdrawnCents: number;
}

export class StatementEntryDto {
  @ApiProperty() id: string;
  @ApiProperty({ enum: ['DEPOSIT', 'WITHDRAWAL', 'BUY', 'SELL'] }) kind: 'DEPOSIT' | 'WITHDRAWAL' | 'BUY' | 'SELL';
  @ApiProperty({ example: 'Compra de 100 PETR4 a R$ 41,83' }) description: string;
  @ApiProperty({ description: 'Valor com sinal (negativo = saída)' }) amountCents: number;
  @ApiProperty({ description: 'Saldo após o lançamento' }) balanceAfterCents: number;
  @ApiProperty() at: string;
  @ApiPropertyOptional() ticker?: string;
}
