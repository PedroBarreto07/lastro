import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { AccountService } from './account.service';
import { BalanceDto, MovementDto, StatementEntryDto } from './dto/account.dto';

@ApiTags('account')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('account')
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Get('balance')
  @ApiOperation({ summary: 'Saldo em conta, reservado em ordens e disponível' })
  @ApiOkResponse({ type: BalanceDto })
  balance(@CurrentUser() user: AuthUser): Promise<BalanceDto> {
    return this.account.balance(user.id);
  }

  @Get('statement')
  @ApiOperation({ summary: 'Extrato com saldo após cada lançamento (mais recentes primeiro)' })
  @ApiOkResponse({ type: [StatementEntryDto] })
  statement(@CurrentUser() user: AuthUser): Promise<StatementEntryDto[]> {
    return this.account.statement(user.id);
  }

  @Post('deposit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Depósito simulado (Pix) na conta da corretora' })
  @ApiOkResponse({ type: BalanceDto })
  deposit(@CurrentUser() user: AuthUser, @Body() dto: MovementDto): Promise<BalanceDto> {
    return this.account.deposit(user.id, dto.amountCents);
  }

  @Post('withdraw')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Saque para a conta bancária (limitado ao saldo disponível)' })
  @ApiOkResponse({ type: BalanceDto })
  @ApiResponse({ status: 422, description: 'Saldo disponível insuficiente' })
  withdraw(@CurrentUser() user: AuthUser, @Body() dto: MovementDto): Promise<BalanceDto> {
    return this.account.withdraw(user.id, dto.amountCents);
  }
}
