import { Controller, Delete, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { AssetDto } from '../market/dto/market.dto';
import { WatchlistService } from './watchlist.service';

@ApiTags('watchlist')
@ApiBearerAuth('JWT')
@ApiUnauthorizedResponse({ description: 'Token ausente, inválido ou expirado' })
@UseGuards(JwtAuthGuard)
@Controller('watchlist')
export class WatchlistController {
  constructor(private readonly watchlist: WatchlistService) {}

  @Get()
  @ApiOperation({ summary: 'Ativos favoritos' })
  @ApiOkResponse({ type: [AssetDto] })
  list(@CurrentUser() user: AuthUser) {
    return this.watchlist.list(user.id);
  }

  @Put(':ticker')
  @ApiOperation({ summary: 'Adiciona um ativo aos favoritos' })
  @ApiOkResponse({ type: [AssetDto] })
  add(@CurrentUser() user: AuthUser, @Param('ticker') ticker: string) {
    return this.watchlist.add(user.id, ticker);
  }

  @Delete(':ticker')
  @ApiOperation({ summary: 'Remove um ativo dos favoritos' })
  @ApiOkResponse({ type: [AssetDto] })
  remove(@CurrentUser() user: AuthUser, @Param('ticker') ticker: string) {
    return this.watchlist.remove(user.id, ticker);
  }
}
