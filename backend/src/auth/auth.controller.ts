import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthResult, AuthService } from './auth.service';
import { CSRF_HEADER, CSRF_HEADER_VALUE, CsrfGuard } from './csrf.guard';
import { AuthResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { clearRefreshCookie, readCookie, REFRESH_COOKIE, setRefreshCookie } from './refresh-cookie';
import { SessionsService } from './sessions.service';

// Limite por IP/minuto nas rotas de autenticação (anti brute-force).
// Ajustável via THROTTLE_AUTH_LIMIT (os testes E2E aumentam esse valor).
const authLimit = () => Number(process.env.THROTTLE_AUTH_LIMIT ?? 10);

@ApiTags('auth')
@ApiTooManyRequestsResponse({ description: 'Muitas tentativas — aguarde' })
@ApiHeader({ name: CSRF_HEADER, description: `Obrigatório: "${CSRF_HEADER_VALUE}" (proteção CSRF)`, required: true })
@ApiForbiddenResponse({ description: 'Header anti-CSRF ausente ou origem não permitida' })
@UseGuards(CsrfGuard)
@Controller('auth')
export class AuthController {
  private readonly secureCookie: boolean;

  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    config: ConfigService,
  ) {
    this.secureCookie = config.get<string>('NODE_ENV') === 'production';
  }

  private send(res: Response, result: AuthResult): AuthResponseDto {
    setRefreshCookie(res, result.refreshToken, this.sessions.ttlSeconds, this.secureCookie);
    return result.body;
  }

  @Post('register')
  @Throttle({ default: { limit: authLimit, ttl: 60_000 } })
  @ApiOperation({ summary: 'Cria uma conta: retorna o access token e grava o refresh token em cookie HttpOnly' })
  @ApiCreatedResponse({ type: AuthResponseDto })
  @ApiBadRequestResponse({ description: 'Dados inválidos ou senha fraca' })
  @ApiConflictResponse({ description: 'E-mail já cadastrado' })
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response): Promise<AuthResponseDto> {
    return this.send(res, await this.auth.register(dto));
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: authLimit, ttl: 60_000 } })
  @ApiOperation({ summary: 'Autentica com e-mail e senha (bloqueio progressivo após 5 erros)' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'Credenciais inválidas' })
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<AuthResponseDto> {
    return this.send(res, await this.auth.login(dto));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: () => authLimit() * 6, ttl: 60_000 } })
  @ApiOperation({ summary: 'Novo access token a partir do cookie de sessão (o refresh token gira a cada uso)' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'Sessão ausente, expirada, revogada ou token reutilizado' })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<AuthResponseDto> {
    try {
      return this.send(res, await this.auth.refresh(readCookie(req, REFRESH_COOKIE)));
    } catch (err) {
      clearRefreshCookie(res, this.secureCookie);
      throw err;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Encerra a sessão atual (revoga o refresh token e o access token)' })
  @ApiNoContentResponse()
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(readCookie(req, REFRESH_COOKIE));
    clearRefreshCookie(res, this.secureCookie);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @ApiOperation({ summary: 'Encerra todas as sessões do usuário em todos os dispositivos' })
  @ApiNoContentResponse()
  async logoutAll(@CurrentUser() user: AuthUser, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logoutAll(user.id);
    clearRefreshCookie(res, this.secureCookie);
  }
}
