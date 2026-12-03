import { Injectable, Logger, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Session } from '@prisma/client';
import { CryptoService } from '../common/crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';

const REUSE_GRACE_MS = 20_000;

export interface IssuedSession {
  session: Session;
  refreshToken: string;
}

/**
 * Sessões de login com refresh token opaco (256 bits).
 * - O banco guarda só o SHA-256 do token: um dump do banco não permite sequestrar sessões.
 * - Rotação a cada uso; o hash anterior fica em `prevTokenHash`. Se um token já girado
 *   reaparecer, alguém o copiou → a sessão inteira é revogada (detecção de reuso, RFC 6819 §5.2.2.3).
 * - Logout revoga a sessão; o JwtAuthGuard confere a sessão a cada requisição, então o
 *   access token morre junto, sem esperar expirar.
 */
@Injectable()
export class SessionsService implements OnModuleInit {
  private readonly logger = new Logger('Security');
  private readonly ttlMs: number;
  private readonly maxPerUser = 10;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.ttlMs = Number(config.get('REFRESH_TOKEN_TTL_DAYS') ?? 7) * 86_400_000;
  }

  get ttlSeconds(): number {
    return Math.floor(this.ttlMs / 1000);
  }

  /** Limpa sessões expiradas ou revogadas há mais de 1 dia. */
  async onModuleInit(): Promise<void> {
    const cutoff = new Date(Date.now() - 86_400_000);
    await this.prisma.session.deleteMany({ where: { OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { lt: cutoff } }] } });
  }

  async create(userId: string): Promise<IssuedSession> {
    const refreshToken = CryptoService.randomToken();
    const session = await this.prisma.session.create({
      data: { userId, tokenHash: CryptoService.hashToken(refreshToken), expiresAt: new Date(Date.now() + this.ttlMs) },
    });
    // limita sessões simultâneas: as mais antigas caem
    const active = await this.prisma.session.findMany({
      where: { userId, revokedAt: null },
      orderBy: { lastUsedAt: 'desc' },
      select: { id: true },
      skip: this.maxPerUser,
    });
    if (active.length) {
      await this.prisma.session.updateMany({ where: { id: { in: active.map((s) => s.id) } }, data: { revokedAt: new Date() } });
    }
    return { session, refreshToken };
  }

  /** Troca o refresh token por um novo (rotação). Lança 401 se inválido, expirado ou reutilizado. */
  async rotate(refreshToken: string): Promise<IssuedSession> {
    const hash = CryptoService.hashToken(refreshToken);
    const current = await this.prisma.session.findUnique({ where: { tokenHash: hash } });
    if (!current) {
      const reused = await this.prisma.session.findUnique({ where: { prevTokenHash: hash } });
      // Tolerância curta: duas abas renovando juntas mandam o mesmo cookie — não é roubo.
      const race = reused && Date.now() - reused.lastUsedAt.getTime() < REUSE_GRACE_MS;
      if (reused && !reused.revokedAt && !race) {
        await this.prisma.session.update({ where: { id: reused.id }, data: { revokedAt: new Date() } });
        this.logger.warn(`Reuso de refresh token detectado — sessão ${reused.id} (usuário ${reused.userId}) revogada`);
      }
      throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    }
    if (current.revokedAt || current.expiresAt < new Date()) {
      throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    }
    const next = CryptoService.randomToken();
    // updateMany com o hash atual no filtro: duas renovações simultâneas não geram dois tokens válidos
    const { count } = await this.prisma.session.updateMany({
      where: { id: current.id, tokenHash: hash, revokedAt: null },
      data: { tokenHash: CryptoService.hashToken(next), prevTokenHash: hash, lastUsedAt: new Date() },
    });
    if (count !== 1) throw new UnauthorizedException('Sessão expirada. Entre novamente.');
    const session = await this.prisma.session.findUniqueOrThrow({ where: { id: current.id } });
    return { session, refreshToken: next };
  }

  /** Sessão válida para o access token? (consultado pelo guard a cada requisição) */
  async isActive(sessionId: string, userId: string): Promise<boolean> {
    const s = await this.prisma.session.findUnique({
      where: { id: sessionId },
      select: { userId: true, revokedAt: true, expiresAt: true },
    });
    return !!s && s.userId === userId && !s.revokedAt && s.expiresAt > new Date();
  }

  async revokeByToken(refreshToken: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { tokenHash: CryptoService.hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAll(userId: string): Promise<number> {
    const { count } = await this.prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    return count;
  }
}
