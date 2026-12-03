import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { Sanitize } from '../../common/transforms/sanitize.transform';
import { IsStrongPassword } from '../password.policy';

export class RegisterDto {
  @ApiProperty({ example: 'Ana Souza', minLength: 2, maxLength: 60 })
  @Sanitize()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name: string;

  @ApiProperty({ example: 'ana@lastro.dev' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'E-mail inválido' })
  @MaxLength(120)
  email: string;

  @ApiProperty({
    example: 'Futuro@2030',
    description: 'Mín. 8 caracteres, com letra maiúscula, minúscula e número.',
    minLength: 8,
  })
  @IsString()
  @MinLength(8, { message: 'A senha precisa ter pelo menos 8 caracteres' })
  @MaxLength(128, { message: 'A senha pode ter no máximo 128 caracteres' })
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, {
    message: 'A senha precisa ter letra maiúscula, minúscula e número',
  })
  @IsStrongPassword()
  password: string;
}
