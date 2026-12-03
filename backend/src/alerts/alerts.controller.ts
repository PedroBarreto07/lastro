import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { AlertsService } from './alerts.service';
import { AlertDto, CreateAlertDto } from './dto/alert.dto';

@ApiTags('alerts')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  @ApiOperation({ summary: 'Alertas de preço (ativos e disparados)' })
  @ApiOkResponse({ type: [AlertDto] })
  list(@CurrentUser() user: AuthUser): Promise<AlertDto[]> {
    return this.alerts.list(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Cria alerta — dispara em tempo real pelo stream de cotações' })
  @ApiCreatedResponse({ type: AlertDto })
  @ApiBadRequestResponse({ description: 'Alvo já atingido ou dados inválidos' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateAlertDto): Promise<AlertDto> {
    return this.alerts.create(user.id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Exclui um alerta' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<void> {
    return this.alerts.remove(user.id, id);
  }
}
