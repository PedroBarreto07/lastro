import { Body, Controller, Delete, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { OrderDto, PlaceOrderDto } from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('orders')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Ordens do usuário (mais recentes primeiro)' })
  @ApiQuery({ name: 'status', required: false, enum: ['PENDING', 'FILLED', 'CANCELLED', 'REJECTED'] })
  @ApiOkResponse({ type: [OrderDto] })
  list(@CurrentUser() user: AuthUser, @Query('status') status?: string): Promise<OrderDto[]> {
    return this.orders.list(user.id, status);
  }

  @Post()
  @ApiOperation({ summary: 'Envia uma ordem de compra ou venda (a mercado ou limitada)' })
  @ApiCreatedResponse({ type: OrderDto })
  @ApiResponse({ status: 422, description: 'Saldo insuficiente, ativo fora da carteira ou quantidade maior que a posição livre' })
  place(@CurrentUser() user: AuthUser, @Body() dto: PlaceOrderDto): Promise<OrderDto> {
    return this.orders.place(user.id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Cancela uma ordem aberta (libera o saldo ou as ações reservadas)' })
  @ApiOkResponse({ type: OrderDto })
  @ApiNotFoundResponse()
  cancel(@CurrentUser() user: AuthUser, @Param('id') id: string): Promise<OrderDto> {
    return this.orders.cancel(user.id, id);
  }
}
