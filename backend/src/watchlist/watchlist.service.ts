import { BadRequestException, Injectable } from '@nestjs/common';
import { AssetsService, AssetSummary } from '../market/assets.service';
import { PrismaService } from '../prisma/prisma.service';

const MAX_ITEMS = 50;

/** Ativos favoritos do usuário (aparecem no Mercado, na faixa de cotações e no stream). */
@Injectable()
export class WatchlistService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assets: AssetsService,
  ) {}

  async list(userId: string): Promise<AssetSummary[]> {
    const rows = await this.prisma.watchItem.findMany({
      where: { userId },
      include: { asset: true },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(({ asset: { ticker, name, sector, type } }) => ({ ticker, name, sector, type }));
  }

  async tickers(userId: string): Promise<string[]> {
    return (await this.list(userId)).map((a) => a.ticker);
  }

  async add(userId: string, ticker: string): Promise<AssetSummary[]> {
    const asset = await this.assets.byTicker(ticker);
    const count = await this.prisma.watchItem.count({ where: { userId } });
    if (count >= MAX_ITEMS) throw new BadRequestException(`Limite de ${MAX_ITEMS} ativos na lista`);
    await this.prisma.watchItem.upsert({
      where: { userId_assetId: { userId, assetId: asset.id } },
      update: {},
      create: { userId, assetId: asset.id },
    });
    return this.list(userId);
  }

  async remove(userId: string, ticker: string): Promise<AssetSummary[]> {
    await this.prisma.watchItem.deleteMany({ where: { userId, asset: { ticker: ticker.toUpperCase() } } });
    return this.list(userId);
  }
}
