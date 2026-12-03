import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Asset, PriceAlert } from '@prisma/client';
import { AssetsService } from '../market/assets.service';
import { MarketService } from '../market/market.service';
import { Quote } from '../market/providers/market-provider';
import { PrismaService } from '../prisma/prisma.service';
import { AlertDirection, isValidNewAlert, shouldTrigger } from './alert.rules';
import { AlertDto, CreateAlertDto } from './dto/alert.dto';

type AlertWithAsset = PriceAlert & { asset: Asset };

@Injectable()
export class AlertsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly assets: AssetsService,
    private readonly market: MarketService,
  ) {}

  async list(userId: string): Promise<AlertDto[]> {
    const rows = await this.prisma.priceAlert.findMany({
      where: { userId },
      include: { asset: true },
      orderBy: [{ active: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map(AlertsService.toDto);
  }

  async create(userId: string, dto: CreateAlertDto): Promise<AlertDto> {
    const asset = await this.assets.byTicker(dto.ticker);
    const [quote] = await this.market.quotes([asset.ticker]);
    if (!isValidNewAlert(dto.direction, dto.targetCents, quote.priceCents)) {
      throw new BadRequestException(
        dto.direction === 'ABOVE'
          ? 'Para "subir até", o preço-alvo precisa estar acima da cotação atual'
          : 'Para "cair até", o preço-alvo precisa estar abaixo da cotação atual',
      );
    }
    const active = await this.prisma.priceAlert.count({ where: { userId, active: true } });
    if (active >= 50) throw new BadRequestException('Limite de 50 alertas ativos');
    const row = await this.prisma.priceAlert.create({
      data: { userId, assetId: asset.id, direction: dto.direction, targetCents: dto.targetCents },
      include: { asset: true },
    });
    return AlertsService.toDto(row);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.priceAlert.deleteMany({ where: { id, userId } });
    if (count === 0) throw new NotFoundException('Alerta não encontrado');
  }

  async watchedTickers(userId: string): Promise<string[]> {
    const rows = await this.prisma.priceAlert.findMany({
      where: { userId, active: true },
      select: { asset: { select: { ticker: true } } },
    });
    return rows.map((r) => r.asset.ticker);
  }

  /** Avalia os alertas ativos do usuário contra as cotações; marca e devolve os disparados. */
  async evaluate(userId: string, quotes: Quote[]): Promise<AlertDto[]> {
    const byTicker = new Map(quotes.map((q) => [q.ticker, q]));
    const active = await this.prisma.priceAlert.findMany({
      where: { userId, active: true },
      include: { asset: true },
    });
    const fired: AlertDto[] = [];
    for (const a of active) {
      const q = byTicker.get(a.asset.ticker);
      if (!q || !shouldTrigger(a.direction as AlertDirection, a.targetCents, q.priceCents)) continue;
      // updateMany com active:true evita disparo duplo em streams concorrentes
      const { count } = await this.prisma.priceAlert.updateMany({
        where: { id: a.id, active: true },
        data: { active: false, triggeredAt: new Date(), triggeredPriceCents: q.priceCents },
      });
      if (count === 1) {
        fired.push(
          AlertsService.toDto({ ...a, active: false, triggeredAt: new Date(), triggeredPriceCents: q.priceCents }),
        );
      }
    }
    return fired;
  }

  static toDto(a: AlertWithAsset): AlertDto {
    return {
      id: a.id,
      ticker: a.asset.ticker,
      assetName: a.asset.name,
      direction: a.direction as AlertDirection,
      targetCents: a.targetCents,
      active: a.active,
      triggeredAt: a.triggeredAt,
      triggeredPriceCents: a.triggeredPriceCents,
      createdAt: a.createdAt,
    };
  }
}
