import { useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useQuoteVersion } from '../context/MarketContext';
import { brl, indexValue, pctSigned } from '../lib/format';

const INDEX: Record<string, { label: string; unit: 'pts' | 'BRL' }> = {
  IBOV: { label: 'Ibovespa', unit: 'pts' },
  USDBRL: { label: 'Dólar', unit: 'BRL' },
};

/**
 * Faixa de cotações ao vivo (índices, carteira, favoritos e alertas). Pausa ao passar o mouse/focar;
 * com movimento reduzido vira uma lista estática rolável. Cada item abre o ativo.
 */
export function TickerTape({ tickers }: { tickers: string[] }) {
  const reduce = useReducedMotion();
  const { get } = useQuoteVersion();
  const items = tickers.map((t) => get(t)).filter((q): q is NonNullable<typeof q> => !!q);
  if (items.length === 0) return null;

  const row = (hidden: boolean) =>
    items.map((q) => {
      const idx = INDEX[q.ticker];
      return (
        <li key={q.ticker} className="shrink-0">
          <Link
            to={idx ? `/indice/${q.ticker}` : `/ativo/${q.ticker}`}
            tabIndex={hidden ? -1 : undefined}
            className="flex items-baseline gap-2 rounded-full px-4 py-0.5 hover:bg-realce"
          >
            <span className="font-bold">{idx?.label ?? q.ticker}</span>
            <span className="num">{idx ? indexValue(q.priceCents, idx.unit) : brl(q.priceCents)}</span>
            <span className={`num text-xs font-semibold ${q.changeCents >= 0 ? 'text-alta' : 'text-baixa'}`}>{pctSigned(q.changePct)}</span>
          </Link>
        </li>
      );
    });

  return (
    <section aria-label="Cotações ao vivo" className="group border-b border-linha bg-folha/80 text-sm">
      <div className={`overflow-hidden ${reduce ? 'overflow-x-auto' : ''}`}>
        <div
          className={`flex w-max py-1.5 ${reduce ? '' : 'animate-tape group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]'}`}
        >
          <ul className="flex">{row(false)}</ul>
          {/* cópia para o loop contínuo — invisível para leitores de tela */}
          {!reduce && (
            <ul className="flex" aria-hidden>
              {row(true)}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
