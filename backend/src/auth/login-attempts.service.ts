import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const FREE_ATTEMPTS = 5;
const BASE_LOCK_MS = 60_000; // 1 min, dobrando a cada erro extra
const MAX_LOCK_MS = 60 * 60_000; // teto de 1 h
const FORGET_AFTER_MS = 24 * 60 * 60_000;

/**
 * Bloqueio progressivo por e-mail (complementa o rate limit por IP, que não pega ataques
 * distribuídos contra uma conta). Chaveado pelo índice cego do e-mail e aplicado também a
 * e-mails inexistentes: a resposta é idêntica, sem enumeração de contas.
 */
@Injectable()
export class LoginAttemptsService {
  private readonly logger = new Logger('Security');

  constructor(private readonly prisma: PrismaService) {}

  async assertNotLocked(emailHash: string): Promise<void> {
    const row = await this.prisma.loginAttempt.findUnique({ where: { emailHash } });
    if (row?.lockedUntil && row.lockedUntil > new Date()) {
      const minutes = Math.max(1, Math.ceil((row.lockedUntil.getTime() - Date.now()) / 60_000));
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          error: 'Too Many Requests',
          message: `Muitas tentativas para este e-mail. Tente novamente em ${minutes} min.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async registerFailure(emailHash: string): Promise<void> {
    const prev = await this.prisma.loginAttempt.findUnique({ where: { emailHash } });
    const stale = prev && Date.now() - prev.updatedAt.getTime() > FORGET_AFTER_MS;
    const failures = (stale ? 0 : prev?.failures ?? 0) + 1;
    const extra = failures - FREE_ATTEMPTS;
    const lockedUntil = extra >= 0 ? new Date(Date.now() + Math.min(MAX_LOCK_MS, BASE_LOCK_MS * 2 ** extra)) : null;
    await this.prisma.loginAttempt.upsert({
      where: { emailHash },
      create: { emailHash, failures, lockedUntil },
      update: { failures, lockedUntil },
    });
    if (lockedUntil) this.logger.warn(`Login bloqueado temporariamente após ${failures} falhas (e-mail #${emailHash.slice(0, 12)})`);
  }

  async reset(emailHash: string): Promise<void> {
    await this.prisma.loginAttempt.deleteMany({ where: { emailHash } });
  }

  /** Remove registros antigos (chamado periodicamente pelo AuthService). */
  async prune(): Promise<void> {
    await this.prisma.loginAttempt.deleteMany({ where: { updatedAt: { lt: new Date(Date.now() - FORGET_AFTER_MS) } } });
  }
}
