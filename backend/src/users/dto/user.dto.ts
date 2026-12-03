import { ApiProperty } from '@nestjs/swagger';

/** Representação pública do usuário — nunca expõe o hash da senha nem os campos cifrados. */
export class UserDto {
  @ApiProperty({ example: 'clx0abc123' })
  id: string;

  @ApiProperty({ example: 'Ana Souza' })
  name: string;

  @ApiProperty({ example: 'ana@lastro.dev' })
  email: string;

  @ApiProperty()
  createdAt: Date;
}

export class UserStatsDto extends UserDto {
  @ApiProperty({ example: 18 })
  tradesCount: number;

  @ApiProperty({ example: 3 })
  activeAlerts: number;
}
