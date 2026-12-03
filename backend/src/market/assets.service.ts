import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import type { Asset } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CATALOG, isIndex, MOVERS_UNIVERSE, TICKER_RE } from './catalog';
import { MarketService } from './market.service';
import { AssetProfile } from './providers/market-provider';

export interface AssetSummary {
  ticker: string;
  name: string;
  sector: string;
  type: string;
}

@Injectable()
export class AssetsService implements OnModuleInit {
  private readonly logger = new Logger(AssetsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly market: MarketService,
  ) {}

  /** Garante o catálogo no banco (idempotente) — a API funciona mesmo sem rodar o seed. */
  async onModuleInit(): Promise<void> {
    for (const a of CATALOG) {
      await this.prisma.asset.upsert({
        where: { ticker: a.ticker },
        update: { name: a.name, sector: a.sector, type: a.type },
        create: a,
      });
    }
    const all = await this.prisma.asset.findMany({ select: { ticker: true } });
    this.market.register(all.map((a) => a.ticker));
    this.logger.log(`Catálogo sincronizado: ${all.length} ativos (${CATALOG.length} fixos)`);
    if (this.market.openUniverse) void this.preload(all.map((a) => a.ticker));
  }

  /** Em segundo plano, inclui no catálogo os ativos líquidos usados em "maiores altas e baixas". */
  private async preload(existing: string[]): Promise<void> {
    const have = new Set(existing);
    for (const ticker of MOVERS_UNIVERSE.filter((t) => !have.has(t))) {
      try {
        const profile = await this.market.lookup(ticker);
        if (profile) await this.ensure(profile);
      } catch (err) {
        this.logger.warn(`Não foi possível incluir ${ticker}: ${(err as Error).message}`);
      }
    }
  }

  /**
   * Busca no catálogo local e, com um provedor que cobre a B3 inteira (Yahoo),
   * também em todos os ativos listados — o ativo só entra no banco quando é usado.
   */
  async list(search?: string): Promise<AssetSummary[]> {
    const raw = search?.trim() ?? '';
    const q = raw.toUpperCase();
    const local = await this.prisma.asset.findMany({
      where: q ? { OR: [{ ticker: { contains: q } }, { name: { contains: raw } }] } : undefined,
      orderBy: { ticker: 'asc' },
      take: q ? 20 : undefined,
    });
    const rows: AssetSummary[] = local.map(({ ticker, name, sector, type }) => ({ ticker, name, sector, type }));
    if (q.length >= 2 && this.market.openUniverse) {
      const seen = new Set(rows.map((r) => r.ticker));
      for (const p of await this.market.search(raw)) if (!seen.has(p.ticker)) rows.push(p);
    }
    // ticker exato primeiro, depois os que começam com o termo
    return rows
      .map((r) => ({ r, score: r.ticker === q ? 0 : r.ticker.startsWith(q) ? 1 : 2 }))
      .sort((a, b) => a.score - b.score || a.r.ticker.localeCompare(b.r.ticker))
      .map((x) => x.r)
      .slice(0, q ? 12 : undefined);
  }

  /** Ativo do catálogo; se não estiver lá e o provedor conhecer o ticker, inclui sob demanda. */
  async byTicker(raw: string): Promise<Asset> {
    const ticker = raw.trim().toUpperCase();
    if (isIndex(ticker)) throw new NotFoundException(`${ticker} é um índice de referência e não pode ser negociado`);
    if (!TICKER_RE.test(ticker)) throw new NotFoundException(`Ticker inválido: ${raw}`);
    const asset = await this.prisma.asset.findUnique({ where: { ticker } });
    if (asset) return asset;
    if (this.market.openUniverse) {
      const profile = await this.market.lookup(ticker);
      if (profile) return this.ensure(profile);
    }
    throw new NotFoundException(`Ativo ${ticker} não encontrado na B3`);
  }

  private async ensure(profile: AssetProfile): Promise<Asset> {
    this.market.register([profile.ticker]);
    const quote = await this.market.quotes([profile.ticker]).catch(() => []);
    const row = await this.prisma.asset.upsert({
      where: { ticker: profile.ticker },
      update: {},
      create: { ...profile, basePriceCents: quote[0]?.priceCents ?? 100 },
    });
    this.logger.log(`Ativo incluído no catálogo: ${row.ticker} (${row.name})`);
    return row;
  }
}
