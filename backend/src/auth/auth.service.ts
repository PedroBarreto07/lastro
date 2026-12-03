import { ConflictException, Injectable, Logger, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import { UsersService } from '../users/users.service';
import { AuthResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginAttemptsService } from './login-attempts.service';
import { PasswordService } from './password.service';
import { SessionsService } from './sessions.service';

export interface AuthResult {
  body: AuthResponseDto;
  refreshToken: string;
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger('Security');
  // Hash "falso" para equalizar o tempo de resposta quando o e-mail não existe
  // (mitiga enumeração de usuários por timing). Gerado uma vez, sob demanda.
  private dummyHash?: Promise<string>;

  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly sessions: SessionsService,
    private readonly attempts: LoginAttemptsService,
  ) {}

  onModuleInit(): void {
    void this.attempts.prune().catch(() => undefined);
  }

  async register(dto: RegisterDto): Promise<AuthResult> {
    const existing = await this.users.findByEmail(dto.email);
    if (existing) throw new ConflictException('Este e-mail já está cadastrado');
    const passwordHash = await this.passwords.hash(dto.password);
    const user = await this.users.create({ name: dto.name, email: dto.email, passwordHash });
    this.logger.log(`Conta criada (usuário ${user.id})`);
    return this.startSession(user);
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const emailHash = this.users.emailHash(dto.email);
    await this.attempts.assertNotLocked(emailHash);
    const user = await this.users.findByEmail(dto.email);
    const valid = await this.passwords.verify(dto.password, user?.passwordHash ?? (await this.getDummyHash()));
    if (!user || !valid) {
      await this.attempts.registerFailure(emailHash);
      this.logger.warn(`Login falhou (e-mail #${emailHash.slice(0, 12)})`);
      // Mensagem genérica: não revela se o e-mail existe.
      throw new UnauthorizedException('E-mail ou senha incorretos');
    }
    await this.attempts.reset(emailHash);
    if (this.passwords.needsRehash(user.passwordHash)) {
      await this.users.updatePasswordHash(user.id, await this.passwords.hash(dto.password));
    }
    return this.startSession(user);
  }

  /** Renova o access token a partir do refresh token (cookie HttpOnly), girando o refresh. */
  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    if (!refreshToken) throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    const { session, refreshToken: next } = await this.sessions.rotate(refreshToken);
    const user = await this.users.findById(session.userId);
    if (!user) throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    return { body: await this.buildResponse(user, session.id), refreshToken: next };
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.sessions.revokeByToken(refreshToken);
  }

  async logoutAll(userId: string): Promise<number> {
    const count = await this.sessions.revokeAll(userId);
    this.logger.log(`Todas as sessões encerradas (usuário ${userId}, ${count} sessão(ões))`);
    return count;
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= this.passwords.hash('lastro-dummy-password');
    return this.dummyHash;
  }

  private async startSession(user: User): Promise<AuthResult> {
    const { session, refreshToken } = await this.sessions.create(user.id);
    return { body: await this.buildResponse(user, session.id), refreshToken };
  }

  private async buildResponse(user: User, sessionId: string): Promise<AuthResponseDto> {
    // Sem dados pessoais no JWT (o payload é só base64, legível por qualquer um).
    const accessToken = await this.jwt.signAsync({ sub: user.id, sid: sessionId });
    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.config.get<string>('JWT_EXPIRES_IN') ?? '15m',
      user: this.users.toDto(user),
    };
  }
}
