import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import {
  PerformanceDto,
  RebalanceDto,
  SummaryDto,
  TargetDto,
  ThesisDto,
  UpdateTargetsDto,
  UpdateThesisDto,
} from './dto/portfolio.dto';
import { TradeDto } from './dto/trade.dto';
import { PortfolioService } from './portfolio.service';
import { ThesesService } from './theses.service';
import { TradesService } from './trades.service';

@ApiTags('portfolio')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('portfolio')
export class PortfolioController {
  constructor(
    private readonly portfolio: PortfolioService,
    private readonly theses: ThesesService,
  ) {}

  @Get('summary')
  @ApiOperation({ summary: 'Posições com preço médio, cotação atual, L/P e alocação por setor' })
  @ApiOkResponse({ type: SummaryDto })
  summary(@CurrentUser() user: AuthUser): Promise<SummaryDto> {
    return this.portfolio.summary(user.id);
  }

  @Get('performance')
  @ApiOperation({ summary: 'Série diária do patrimônio e do capital aportado' })
  @ApiQuery({ name: 'days', required: false, example: 90 })
  @ApiOkResponse({ type: PerformanceDto })
  performance(
    @CurrentUser() user: AuthUser,
    @Query('days', new DefaultValuePipe(90), ParseIntPipe) days: number,
  ): Promise<PerformanceDto> {
    return this.portfolio.performance(user.id, Math.min(Math.max(days, 7), 1100));
  }

  @Get('targets')
  @ApiOperation({ summary: 'Metas de alocação por setor' })
  @ApiOkResponse({ type: [TargetDto] })
  targets(@CurrentUser() user: AuthUser): Promise<TargetDto[]> {
    return this.portfolio.getTargets(user.id);
  }

  @Put('targets')
  @ApiOperation({ summary: 'Define as metas por setor (somando 100%)' })
  @ApiOkResponse({ type: [TargetDto] })
  @ApiBadRequestResponse({ description: 'Metas não somam 100% ou setor inválido' })
  setTargets(@CurrentUser() user: AuthUser, @Body() dto: UpdateTargetsDto): Promise<TargetDto[]> {
    return this.portfolio.setTargets(user.id, dto.targets);
  }

  @Get('rebalance')
  @ApiOperation({ summary: 'Como distribuir um aporte para aproximar a carteira das metas' })
  @ApiQuery({ name: 'contributionCents', example: 100000 })
  @ApiOkResponse({ type: RebalanceDto })
  rebalance(
    @CurrentUser() user: AuthUser,
    @Query('contributionCents', new DefaultValuePipe(0), ParseIntPipe) contribution: number,
  ): Promise<RebalanceDto> {
    return this.portfolio.rebalance(user.id, contribution);
  }

  @Get('theses/:ticker')
  @ApiOperation({ summary: 'Tese de investimento do ativo (decifrada)' })
  @ApiOkResponse({ type: ThesisDto })
  getThesis(@CurrentUser() user: AuthUser, @Param('ticker') ticker: string): Promise<ThesisDto> {
    return this.theses.get(user.id, ticker);
  }

  @Put('theses/:ticker')
  @ApiOperation({ summary: 'Salva a tese (cifrada com AES-256-GCM). Texto vazio apaga.' })
  @ApiOkResponse({ type: ThesisDto })
  putThesis(
    @CurrentUser() user: AuthUser,
    @Param('ticker') ticker: string,
    @Body() dto: UpdateThesisDto,
  ): Promise<ThesisDto> {
    return this.theses.put(user.id, ticker, dto.text);
  }
}

/** Histórico de operações executadas. Novas operações nascem de ordens (POST /orders). */
@ApiTags('trades')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('trades')
export class TradesController {
  constructor(private readonly trades: TradesService) {}

  @Get()
  @ApiOperation({ summary: 'Histórico de operações (mais recentes primeiro)' })
  @ApiOkResponse({ type: [TradeDto] })
  list(@CurrentUser() user: AuthUser): Promise<TradeDto[]> {
    return this.trades.list(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detalhe da operação com a nota decifrada' })
  @ApiOkResponse({ type: TradeDto })
  @ApiNotFoundResponse()
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<TradeDto> {
    return this.trades.findOne(user.id, id);
  }
}
