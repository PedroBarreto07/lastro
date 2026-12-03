import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import type { User } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { CryptoService } from '../common/crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import { UserDto, UserStatsDto } from './dto/user.dto';

export const DEFAULT_WATCHLIST = ['PETR4', 'VALE3', 'ITUB4', 'WEGE3', 'BOVA11'];

/** AAD de cada campo: o ciphertext só abre no registro (e na coluna) em que foi gravado. */
const aad = (userId: string, field: 'email' | 'name') => `user:${userId}:${field}`;
const LEGACY = 'legacy:';

@Injectable()
export class UsersService implements OnModuleInit {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  /** Cifra contas criadas antes da migração de segurança (nome/e-mail ainda em claro). */
  async onModuleInit(): Promise<void> {
    const legacy = await this.prisma.user.findMany({ where: { emailHash: { startsWith: LEGACY } } });
    for (const u of legacy) {
      const email = CryptoService.isSealed(u.emailEnc) ? this.crypto.open(u.emailEnc, aad(u.id, 'email')) : u.emailEnc;
      const name = CryptoService.isSealed(u.nameEnc) ? this.crypto.open(u.nameEnc, aad(u.id, 'name')) : u.nameEnc;
      await this.prisma.user.update({ where: { id: u.id }, data: this.sealedFields(u.id, email, name) });
    }
    if (legacy.length) this.logger.log(`Dados pessoais cifrados para ${legacy.length} conta(s) existente(s)`);
  }

  emailHash(email: string): string {
    return this.crypto.blindIndex(email.trim().toLowerCase(), 'user-email');
  }

  private sealedFields(id: string, email: string, name: string) {
    return {
      emailHash: this.emailHash(email),
      emailEnc: this.crypto.seal(email.trim().toLowerCase(), aad(id, 'email')),
      nameEnc: this.crypto.seal(name, aad(id, 'name')),
    };
  }

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { emailHash: this.emailHash(email) } });
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
  }

  /** Cria a conta já com uma watchlist inicial (ativos do catálogo fixo). */
  create(data: { name: string; email: string; passwordHash: string }): Promise<User> {
    const id = randomUUID();
    return this.prisma.user.create({
      data: {
        id,
        ...this.sealedFields(id, data.email, data.name),
        passwordHash: data.passwordHash,
        watchlist: { create: DEFAULT_WATCHLIST.map((ticker) => ({ asset: { connect: { ticker } } })) },
      },
    });
  }

  async getProfile(userId: string): Promise<UserStatsDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Usuário não encontrado');
    const [tradesCount, activeAlerts] = await Promise.all([
      this.prisma.trade.count({ where: { userId } }),
      this.prisma.priceAlert.count({ where: { userId, active: true } }),
    ]);
    return { ...this.toDto(user), tradesCount, activeAlerts };
  }

  /** Representação pública, com nome e e-mail decifrados. */
  toDto(user: User): UserDto {
    return {
      id: user.id,
      name: this.crypto.open(user.nameEnc, aad(user.id, 'name')),
      email: this.crypto.open(user.emailEnc, aad(user.id, 'email')),
      createdAt: user.createdAt,
    };
  }
}
