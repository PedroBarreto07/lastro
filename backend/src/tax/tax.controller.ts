import { Controller, DefaultValuePipe, Get, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { todayB3 } from '../common/dates';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { TaxReportDto } from './dto/tax.dto';
import { TaxService } from './tax.service';

@ApiTags('tax')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('tax')
export class TaxController {
  constructor(private readonly tax: TaxService) {}

  @Get('report')
  @ApiOperation({
    summary: 'Apuração mensal de IR (isenção de R$ 20 mil, 15%/20%, compensação de prejuízo, DARF)',
  })
  @ApiQuery({ name: 'year', required: false, example: 2026 })
  @ApiOkResponse({ type: TaxReportDto })
  report(
    @CurrentUser() user: AuthUser,
    @Query('year', new DefaultValuePipe(todayB3().getUTCFullYear()), ParseIntPipe) year: number,
  ): Promise<TaxReportDto> {
    return this.tax.report(user.id, year);
  }
}
