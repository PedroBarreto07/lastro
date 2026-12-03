import { motion } from 'framer-motion';
import { useLiveQuote } from '../context/MarketContext';
import { brl, brlSigned, pct, pctSigned, qty, toneOf, toneText } from '../lib/format';
import { sectorColor } from '../lib/sectors';
import type { Position } from '../lib/types';

/**
 * Uma posição. No mobile é um card do carrossel; no desktop vira uma linha de tabela.
 * Clicar abre a página do ativo (gráfico completo + boleta).
 */
export function PositionItem({ position, onOpen }: { position: Position; onOpen(p: Position): void }) {
  const live = useLiveQuote(position.ticker);
  const price = live?.priceCents ?? position.priceCents;
  const change = live?.changePct ?? position.dayChangePct;
  const value = price * position.quantity;
  const unrealized = value - position.costCents;
  const unrealizedPct = position.costCents ? (unrealized / position.costCents) * 100 : 0;

  return (
    <motion.li
      layout="position"
      data-testid="position"
      className="relative w-[78%] shrink-0 snap-start sm:w-[46%] md:w-auto"
    >
      <button
        type="button"
        onClick={() => onOpen(position)}
        className="cartao grid h-full w-full grid-cols-2 gap-y-3 p-5 text-left transition-colors hover:border-musgo/40 md:grid-cols-[minmax(10rem,1.6fr)_1fr_1fr_1fr_1fr] md:items-center md:gap-4 md:rounded-2xl md:border-0 md:px-4 md:py-3 md:shadow-none md:hover:bg-realce"
        aria-label={`${position.ticker}, ${qty(position.quantity)} unidades, ${brl(value)}, ${pctSigned(unrealizedPct)} desde a compra. Ver detalhes`}
      >
        <span className="col-span-2 flex items-center gap-3 md:col-span-1">
          <span aria-hidden className="h-8 w-1.5 rounded-full" style={{ background: sectorColor(position.sector) }} />
          <span className="min-w-0">
            <span className="block font-bold">{position.ticker}</span>
            <span className="block truncate text-xs text-musgo">{position.name}</span>
          </span>
        </span>

        <span className="md:text-right">
          <span className="block text-xs text-musgo md:hidden">Cotação</span>
          <span className="num block whitespace-nowrap font-semibold">{brl(price)}</span>
          <span className={`num block whitespace-nowrap text-xs font-semibold ${toneText[toneOf(change)]}`}>{pctSigned(change)}</span>
        </span>

        <span className="text-right md:text-right">
          <span className="block text-xs text-musgo md:hidden">Posição</span>
          <span className="num block whitespace-nowrap font-semibold">{brl(value)}</span>
          <span className="num block whitespace-nowrap text-xs text-musgo">{qty(position.quantity)} × PM {brl(position.avgPriceCents)}</span>
        </span>

        <span className="md:text-right">
          <span className="block text-xs text-musgo md:hidden">Resultado</span>
          <span className={`num block whitespace-nowrap font-semibold ${toneText[toneOf(unrealized)]}`}>{brlSigned(unrealized)}</span>
          <span className={`num block whitespace-nowrap text-xs ${toneText[toneOf(unrealized)]}`}>{pctSigned(unrealizedPct)}</span>
        </span>

        <span className="text-right">
          <span className="block text-xs text-musgo md:hidden">Peso</span>
          <span className="num block whitespace-nowrap font-semibold">{pct(position.weightBps / 100, 1)}</span>
        </span>
      </button>
    </motion.li>
  );
}
