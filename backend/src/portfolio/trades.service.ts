import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Asset, Trade } from '@prisma/client';
import { CryptoService } from '../common/crypto/crypto.service';
import { dayKey, isWeekday, parseDay, todayB3 } from '../common/dates';
import { AssetsService } from '../market/assets.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTradeDto, TradeDto } from './dto/trade.dto';
import { AssetType, EngineTrade, InsufficientPositionError, runPortfolioEngine } from './engine/portfolio.engine';

type TradeWithAsset = Trade & { asset: Asset };

export function toEngineTrade(t: TradeWithAsset): EngineTrade {
  return {
    id: t.id,
    ticker: t.asset.ticker,
    assetType: t.asset.type as AssetType,
    sector: t.asset.sector,
    side: t.side as 'BUY' | 'SELL',
    quantity: t.quantity,
    priceCents: t.priceCents,
    feesCents: t.feesCents,
    tradedAt: t.tradedAt,
  };
}

@Injectable()
export class TradesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly assets: AssetsService,
  ) {}

  async engineTrades(userId: string): Promise<EngineTrade[]> {
    const rows = await this.prisma.trade.findMany({ where: { userId }, include: { asset: true } });
    return rows.map(toEngineTrade);
  }

  async list(userId: string): Promise<TradeDto[]> {
    const rows = await this.prisma.trade.findMany({
      where: { userId },
      include: { asset: true },
      orderBy: [{ tradedAt: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((r) => this.toDto(r, userId, false));
  }

  async findOne(userId: string, id: string): Promise<TradeDto> {
    return this.toDto(await this.findOwned(userId, id), userId, true);
  }

  async create(userId: string, dto: CreateTradeDto): Promise<TradeDto> {
    const asset = await this.assets.byTicker(dto.ticker);
    let tradedAt: Date;
    try {
      tradedAt = parseDay(dto.tradedAt);
    } catch {
      throw new BadRequestException('Data do pregão inválida');
    }
    if (tradedAt > todayB3()) throw new BadRequestException('A data da operação não pode estar no futuro');
    if (!isWeekday(tradedAt)) throw new BadRequestException('Não há pregão aos sábados e domingos');

    const candidate: EngineTrade = {
      id: 'new',
      ticker: asset.ticker,
      assetType: asset.type as AssetType,
      sector: asset.sector,
      side: dto.side,
      quantity: dto.quantity,
      priceCents: dto.priceCents,
      feesCents: dto.feesCents ?? 0,
      tradedAt,
    };
    // Revalida a carteira inteira: impede venda a descoberto (inclusive retroativa)
    this.assertConsistent([...(await this.engineTrades(userId)), candidate]);

    const note = dto.note?.trim()
      ? this.crypto.encrypt(dto.note.trim(), userId)
      : null;

    const created = await this.prisma.trade.create({
      data: {
        userId,
        assetId: asset.id,
        side: dto.side,
        quantity: dto.quantity,
        priceCents: dto.priceCents,
        feesCents: dto.feesCents ?? 0,
        tradedAt,
        noteCipher: note?.ciphertext,
        noteIv: note?.iv,
        noteAuthTag: note?.authTag,
      },
      include: { asset: true },
    });
    return this.toDto(created, userId, false);
  }

  async remove(userId: string, id: string): Promise<void> {
    const trade = await this.findOwned(userId, id);
    const remaining = (await this.engineTrades(userId)).filter((t) => t.id !== trade.id);
    try {
      runPortfolioEngine(remaining);
    } catch (err) {
      if (err instanceof InsufficientPositionError) {
        throw new ConflictException(
          `Excluir esta operação deixaria a venda de ${err.ticker} em ${err.day} sem posição. Exclua a venda antes.`,
        );
      }
      throw err;
    }
    await this.prisma.trade.delete({ where: { id: trade.id } });
  }

  private assertConsistent(trades: EngineTrade[]): void {
    try {
      runPortfolioEngine(trades);
    } catch (err) {
      if (err instanceof InsufficientPositionError) {
        throw new UnprocessableEntityException({
          statusCode: 422,
          error: 'Unprocessable Entity',
          message: `Você teria ${err.available} ${err.ticker} em ${err.day} e tentou vender ${err.requested}.`,
          available: err.available,
        });
      }
      throw err;
    }
  }

  /** Busca restrita ao dono (anti-IDOR). */
  private async findOwned(userId: string, id: string): Promise<TradeWithAsset> {
    const trade = await this.prisma.trade.findFirst({ where: { id, userId }, include: { asset: true } });
    if (!trade) throw new NotFoundException('Operação não encontrada');
    return trade;
  }

  private toDto(t: TradeWithAsset, userId: string, withNote: boolean): TradeDto {
    const gross = t.priceCents * t.quantity;
    const dto: TradeDto = {
      id: t.id,
      ticker: t.asset.ticker,
      assetName: t.asset.name,
      side: t.side as 'BUY' | 'SELL',
      quantity: t.quantity,
      priceCents: t.priceCents,
      feesCents: t.feesCents,
      totalCents: t.side === 'BUY' ? gross + t.feesCents : gross - t.feesCents,
      tradedAt: dayKey(t.tradedAt),
      hasNote: !!t.noteCipher,
      createdAt: t.createdAt,
    };
    if (withNote && t.noteCipher && t.noteIv && t.noteAuthTag) {
      dto.note = this.crypto.decrypt({ ciphertext: t.noteCipher, iv: t.noteIv, authTag: t.noteAuthTag }, userId);
    }
    return dto;
  }
}
