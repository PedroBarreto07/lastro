/**
 * Seed de demonstração — carteira realista com ~2 anos de operações.
 *   Login: demo@lastro.dev  |  Senha: Demo@2026
 * Executar: npm run db:seed   (recria apenas o usuário demo)
 *
 * Os preços das operações vêm do mesmo provedor que a API usa (Yahoo = fechamentos REAIS
 * da B3 naquele dia; simulado = série determinística), então lucros/prejuízos, o IR e o
 * gráfico da carteira ficam coerentes. O saldo em conta nasce de depósitos que cobrem o histórico.
 */
import 'reflect-metadata';
import { PrismaClient } from '@prisma/client';
import type { ConfigService } from '@nestjs/config';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { b3Fees, buyReserve, requiredOpeningDeposit, tradeCashFlow } from '../src/account/cash';
import { PasswordService } from '../src/auth/password.service';
import { CryptoService } from '../src/common/crypto/crypto.service';
import { addDays, isWeekday, parseDay, todayB3 } from '../src/common/dates';
import { CATALOG } from '../src/market/catalog';
import { MarketService } from '../src/market/market.service';
import { MarketDataProvider } from '../src/market/providers/market-provider';
import type { PrismaService } from '../src/prisma/prisma.service';
import { UsersService } from '../src/users/users.service';
import { SimulatedMarketProvider } from '../src/market/providers/simulated.provider';
import { YahooMarketProvider } from '../src/market/providers/yahoo.provider';
import { DEFAULT_WATCHLIST } from '../src/users/users.service';

// Carrega o .env manualmente (o seed roda fora do Nest)
const envPath = join(__dirname, '..', '.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}

const prisma = new PrismaClient();
if (!/^[0-9a-fA-F]{64}$/.test(process.env.ENCRYPTION_KEY ?? '')) {
  throw new Error('ENCRYPTION_KEY inválida no .env (rode `npm run setup` na raiz)');
}
// Mesmos serviços da API: o seed cifra e faz hash exatamente como ela.
const config = { get: (k: string) => process.env[k], getOrThrow: (k: string) => process.env[k] } as unknown as ConfigService;
const crypto = new CryptoService(config);
const passwords = new PasswordService(config);
const users = new UsersService(prisma as unknown as PrismaService, crypto);
const sim = new SimulatedMarketProvider();
const useYahoo = process.env.MARKET_DATA_PROVIDER === 'yahoo';
const provider: MarketDataProvider = useYahoo ? new YahooMarketProvider(sim) : sim;

/** Fechamento do ativo no dia (Yahoo quando configurado; simulado como reserva). */
async function closeOn(ticker: string, day: Date): Promise<number> {
  if (useYahoo) {
    const series = await provider.history(ticker, addDays(day, -10), day);
    const close = MarketService.closeAt(series, day);
    if (close) return close;
  }
  return sim.closeOn(ticker, day);
}

const encrypt = (text: string, aad: string) => crypto.encrypt(text, aad);

type Plan = { day: string; ticker: string; side: 'BUY' | 'SELL'; qty: number; markup?: number; note?: string };

const PLAN: Plan[] = [
  { day: '2025-03-03', ticker: 'ITUB4', side: 'BUY', qty: 300, note: 'Início da carteira: banco com ROE consistente.' },
  { day: '2025-03-03', ticker: 'WEGE3', side: 'BUY', qty: 200 },
  { day: '2025-03-03', ticker: 'PETR4', side: 'BUY', qty: 400 },
  { day: '2025-03-03', ticker: 'TAEE11', side: 'BUY', qty: 300, note: 'Transmissão de energia, receita previsível.' },
  { day: '2025-06-02', ticker: 'VALE3', side: 'BUY', qty: 200 },
  { day: '2025-06-02', ticker: 'HGLG11', side: 'BUY', qty: 30 },
  { day: '2025-06-02', ticker: 'BOVA11', side: 'BUY', qty: 50 },
  { day: '2025-09-01', ticker: 'PETR4', side: 'SELL', qty: 400, note: 'Zerada para reduzir exposição a commodities.' },
  { day: '2026-02-02', ticker: 'BBAS3', side: 'BUY', qty: 500 },
  { day: '2026-02-02', ticker: 'PRIO3', side: 'BUY', qty: 200 },
  { day: '2026-03-02', ticker: 'WEGE3', side: 'SELL', qty: 120 },
  { day: '2026-03-02', ticker: 'VALE3', side: 'SELL', qty: 200 },
  { day: '2026-03-02', ticker: 'ITUB4', side: 'SELL', qty: 100, note: 'Vendas do mês passam de R$ 20 mil → DARF.' },
  { day: '2026-04-01', ticker: 'MGLU3', side: 'BUY', qty: 1000 },
  { day: '2026-04-01', ticker: 'MGLU3', side: 'SELL', qty: 1000, markup: 1.025, note: 'Day trade após resultado.' },
  { day: '2026-05-04', ticker: 'HGLG11', side: 'SELL', qty: 10 },
  { day: '2026-08-03', ticker: 'ELET3', side: 'BUY', qty: 150 },
  { day: '2026-08-03', ticker: 'ITUB4', side: 'BUY', qty: 100 },
  { day: '2026-10-01', ticker: 'BOVA11', side: 'SELL', qty: 20 },
  { day: '2026-11-03', ticker: 'RDOR3', side: 'BUY', qty: 200 },
];

async function main() {
  for (const a of CATALOG) {
    await prisma.asset.upsert({ where: { ticker: a.ticker }, update: { name: a.name, sector: a.sector, type: a.type }, create: a });
  }
  const assets = new Map((await prisma.asset.findMany()).map((a) => [a.ticker, a]));

  const email = 'demo@lastro.dev';
  await users.onModuleInit(); // cifra contas legadas antes de procurar o demo pelo índice cego
  await prisma.user.deleteMany({ where: { emailHash: users.emailHash(email) } });
  await prisma.loginAttempt.deleteMany({ where: { emailHash: users.emailHash(email) } });
  const user = await users.create({ name: 'Investidor Demo', email, passwordHash: await passwords.hash('Demo@2026') });
  // o seed define a própria watchlist mais abaixo
  await prisma.watchItem.deleteMany({ where: { userId: user.id } });

  const today = todayB3();
  const flows: { at: Date; amountCents: number }[] = [];
  for (const p of PLAN) {
    const day = parseDay(p.day);
    if (day > today || !isWeekday(day)) continue;
    const price = Math.round((await closeOn(p.ticker, day)) * (p.markup ?? 1));
    const feesCents = b3Fees(price * p.qty);
    const note = p.note ? encrypt(p.note, user.id) : null;
    const trade = await prisma.trade.create({
      data: {
        userId: user.id,
        assetId: assets.get(p.ticker)!.id,
        side: p.side,
        quantity: p.qty,
        priceCents: price,
        feesCents,
        tradedAt: day,
        noteCipher: note?.ciphertext,
        noteIv: note?.iv,
        noteAuthTag: note?.authTag,
      },
    });
    const at = new Date(day.getTime() + 15 * 3600_000);
    flows.push({ at, amountCents: tradeCashFlow({ side: p.side, quantity: p.qty, priceCents: price, feesCents }) });
    // cada operação nasceu de uma ordem a mercado executada
    await prisma.order.create({
      data: {
        userId: user.id,
        assetId: assets.get(p.ticker)!.id,
        side: p.side,
        type: 'MARKET',
        quantity: p.qty,
        status: 'FILLED',
        filledPriceCents: price,
        feesCents,
        tradeId: trade.id,
        createdAt: at,
        filledAt: at,
      },
    });
  }

  // Depósitos: um aporte inicial que cobre o histórico + aportes mensais de R$ 2.000
  const deposits: { at: Date; amountCents: number }[] = [];
  for (let d = parseDay('2025-04-01'); d <= today; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    deposits.push({ at: new Date(d.getTime() + 12 * 3600_000), amountCents: 200_000 });
  }
  const firstAt = new Date(parseDay(PLAN[0].day).getTime() + 12 * 3600_000);
  const opening = requiredOpeningDeposit([...flows, ...deposits]) + 1_500_000; // sobra R$ 15 mil em conta
  await prisma.cashMovement.create({
    data: { userId: user.id, kind: 'DEPOSIT', amountCents: opening, description: 'Depósito inicial via Pix', occurredAt: firstAt },
  });
  for (const dep of deposits) {
    await prisma.cashMovement.create({
      data: { userId: user.id, kind: 'DEPOSIT', amountCents: dep.amountCents, description: 'Aporte mensal via Pix', occurredAt: dep.at },
    });
  }

  const targets: [string, number][] = [
    ['Financeiro', 3000],
    ['Utilidade Pública', 2000],
    ['Energia', 1500],
    ['Fundos Imobiliários', 1500],
    ['Bens Industriais', 1000],
    ['ETFs', 1000],
  ];
  for (const [sector, targetBps] of targets) {
    await prisma.allocationTarget.create({ data: { userId: user.id, sector, targetBps } });
  }

  // Alertas relativos ao último fechamento: um bem próximo (deve disparar durante a demo)
  const quotes = new Map<string, number>();
  for (const t of ['VALE3', 'PETR4', 'WEGE3', 'ITUB4']) {
    quotes.set(t, useYahoo ? (await provider.quote(t)).prevCloseCents : sim.closeOn(t, addDays(today, -1)));
  }
  const prev = (t: string) => quotes.get(t)!;
  const alerts: [string, 'ABOVE' | 'BELOW', number][] = [
    ['VALE3', 'ABOVE', Math.round(prev('VALE3') * 1.004)],
    ['PETR4', 'BELOW', Math.round(prev('PETR4') * 0.93)],
    ['WEGE3', 'ABOVE', Math.round(prev('WEGE3') * 1.1)],
  ];
  for (const [ticker, direction, targetCents] of alerts) {
    await prisma.priceAlert.create({ data: { userId: user.id, assetId: assets.get(ticker)!.id, direction, targetCents } });
  }

  const thesis = encrypt(
    'WEG: exportações crescendo e margem estável. Reavaliar se o ROE ficar abaixo de 20% por dois trimestres seguidos.',
    `${user.id}:WEGE3`,
  );
  await prisma.thesis.create({ data: { userId: user.id, assetId: assets.get('WEGE3')!.id, ...thesis } });

  // Uma ordem limitada aberta (compra de ITUB4 5% abaixo do último fechamento) e favoritos
  const limit = Math.round(prev('ITUB4') * 0.95);
  await prisma.order.create({
    data: {
      userId: user.id,
      assetId: assets.get('ITUB4')!.id,
      side: 'BUY',
      type: 'LIMIT',
      quantity: 100,
      limitPriceCents: limit,
      status: 'PENDING',
      feesCents: buyReserve(100, limit) - 100 * limit,
    },
  });
  for (const ticker of [...DEFAULT_WATCHLIST, 'PRIO3', 'HGLG11', 'IVVB11']) {
    await prisma.watchItem.create({ data: { userId: user.id, assetId: assets.get(ticker)!.id } });
  }

  console.log(`✅ Seed concluído: ${email} / Demo@2026 — ${PLAN.length} operações, depósitos, ordem aberta, favoritos, metas, alertas e tese (preços: ${useYahoo ? 'Yahoo' : 'simulado'})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
