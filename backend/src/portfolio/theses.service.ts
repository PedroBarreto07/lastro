import { Injectable } from '@nestjs/common';
import { CryptoService } from '../common/crypto/crypto.service';
import { AssetsService } from '../market/assets.service';
import { PrismaService } from '../prisma/prisma.service';
import { ThesisDto } from './dto/portfolio.dto';

/** Tese de investimento: texto privado, cifrado com AAD = usuário + ticker. */
@Injectable()
export class ThesesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly assets: AssetsService,
  ) {}

  async get(userId: string, ticker: string): Promise<ThesisDto> {
    const asset = await this.assets.byTicker(ticker);
    const row = await this.prisma.thesis.findUnique({ where: { userId_assetId: { userId, assetId: asset.id } } });
    if (!row) return { ticker: asset.ticker, text: '', updatedAt: null };
    const text = this.crypto.decrypt(row, `${userId}:${asset.ticker}`);
    return { ticker: asset.ticker, text, updatedAt: row.updatedAt };
  }

  async put(userId: string, ticker: string, text: string): Promise<ThesisDto> {
    const asset = await this.assets.byTicker(ticker);
    if (!text.trim()) {
      await this.prisma.thesis.deleteMany({ where: { userId, assetId: asset.id } });
      return { ticker: asset.ticker, text: '', updatedAt: null };
    }
    const enc = this.crypto.encrypt(text, `${userId}:${asset.ticker}`);
    const row = await this.prisma.thesis.upsert({
      where: { userId_assetId: { userId, assetId: asset.id } },
      update: enc,
      create: { userId, assetId: asset.id, ...enc },
    });
    return { ticker: asset.ticker, text, updatedAt: row.updatedAt };
  }
}
