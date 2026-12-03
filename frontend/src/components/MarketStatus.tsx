import { useEffect, useState } from 'react';
import { useMarket } from '../context/MarketContext';
import { marketSession, type SessionStatus } from '../lib/session';

/** Recalcula o status do pregão a cada 30 s (e na virada de fase). */
export function useSession(): SessionStatus {
  const [s, setS] = useState(() => marketSession());
  useEffect(() => {
    const id = window.setInterval(() => setS(marketSession()), 30_000);
    const flip = window.setTimeout(() => setS(marketSession()), Math.min(s.msToNext + 500, 2 ** 31 - 1));
    return () => {
      clearInterval(id);
      clearTimeout(flip);
    };
  }, [s.msToNext]);
  return s;
}

/** Pílula com o status do pregão + conexão do stream de cotações. */
export function MarketStatus({ provider, compact }: { provider?: string; compact?: boolean }) {
  const { status } = useMarket();
  const session = useSession();
  const color =
    status === 'offline'
      ? 'bg-baixa'
      : status === 'connecting'
        ? 'bg-musgo'
        : session.phase === 'open'
          ? 'bg-alta'
          : session.phase === 'closed'
            ? 'bg-musgo'
            : 'bg-aviso';
  const text = status === 'offline' ? 'Reconectando…' : status === 'connecting' ? 'Conectando…' : session.label;
  const source = provider === 'yahoo' ? 'Cotações reais B3 (Yahoo, ~15 min de atraso)' : provider === 'brapi' ? 'Cotações B3 via brapi' : 'Cotações simuladas';

  return (
    <span
      className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-linha bg-folha px-3 py-1.5 text-xs font-semibold text-musgo"
      role="status"
      aria-live="polite"
      data-testid="market-status"
      title={`${source}. ${session.label}: ${session.detail}.`}
    >
      <span className="relative flex h-2 w-2" aria-hidden>
        {status === 'live' && session.phase === 'open' && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${color} opacity-60`} />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${color}`} />
      </span>
      <span>{text}</span>
      {!compact && status === 'live' && <span className="hidden font-normal xl:inline">· {session.detail}</span>}
    </span>
  );
}
