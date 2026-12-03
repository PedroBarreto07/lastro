import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Segmented } from '../components/Segmented';
import { useLiveQuote } from '../context/MarketContext';
import { useTradeSheet } from '../context/TradeSheetContext';
import { useCancelOrder, useOrders } from '../hooks/usePortfolio';
import { api } from '../lib/api';
import { brl, dateTimeLabel, monthLabel, pctSigned, qty } from '../lib/format';
import type { Order, OrderStatus } from '../lib/types';

type Filter = 'ALL' | OrderStatus;

const STATUS: Record<OrderStatus, { label: string; cls: string }> = {
  PENDING: { label: 'Aberta', cls: 'bg-aviso/15 text-aviso' },
  FILLED: { label: 'Executada', cls: 'bg-alta/15 text-alta' },
  CANCELLED: { label: 'Cancelada', cls: 'bg-realce text-musgo' },
  REJECTED: { label: 'Recusada', cls: 'bg-baixa/15 text-baixa' },
};

export default function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const initial = (params.get('status') as Filter | null) ?? 'ALL';
  const [filter, setFilter] = useState<Filter>(['ALL', 'PENDING', 'FILLED', 'CANCELLED', 'REJECTED'].includes(initial) ? initial : 'ALL');
  const { data: orders, isLoading } = useOrders();
  const { openTrade } = useTradeSheet();

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: orders?.length ?? 0 };
    for (const o of orders ?? []) c[o.status] = (c[o.status] ?? 0) + 1;
    return c;
  }, [orders]);

  const groups = useMemo(() => {
    const list = (orders ?? []).filter((o) => filter === 'ALL' || o.status === filter);
    const map = new Map<string, Order[]>();
    for (const o of list) {
      const m = o.createdAt.slice(0, 7);
      map.set(m, [...(map.get(m) ?? []), o]);
    }
    return [...map.entries()];
  }, [orders, filter]);

  const change = (f: Filter) => {
    setFilter(f);
    setParams(f === 'ALL' ? {} : { status: f }, { replace: true });
  };

  return (
    <main id="conteudo" className="mx-auto max-w-4xl sensivel px-4 pb-32 pt-6 md:px-8 lg:pb-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Ordens</h1>
          <p className="mt-1 text-musgo">Tudo que você enviou à corretora: executadas, abertas aguardando preço e canceladas.</p>
        </div>
        <button type="button" className="botao-primario" onClick={() => openTrade()}>
          Nova ordem
        </button>
      </div>

      <div className="sem-barra -mx-4 mt-6 overflow-x-auto px-4">
        <Segmented<Filter>
          label="Filtrar ordens"
          value={filter}
          onChange={change}
          options={[
            { value: 'ALL', label: `Todas ${counts.ALL ? `(${counts.ALL})` : ''}` },
            { value: 'PENDING', label: `Abertas ${counts.PENDING ? `(${counts.PENDING})` : ''}` },
            { value: 'FILLED', label: 'Executadas' },
            { value: 'CANCELLED', label: 'Canceladas' },
          ]}
        />
      </div>

      {isLoading ? (
        <div className="mt-6 space-y-3" aria-busy="true" aria-label="Carregando ordens">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="cartao h-16 animate-pulse" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <section className="cartao mt-6 px-6 py-12 text-center">
          <h2 className="text-xl font-bold">{filter === 'PENDING' ? 'Nenhuma ordem aberta' : 'Nenhuma ordem por aqui'}</h2>
          <p className="mt-2 text-musgo">Use uma ordem limitada para comprar ou vender só quando o preço chegar onde você quer.</p>
          <button type="button" className="botao-primario mt-5" onClick={() => openTrade()}>
            Enviar uma ordem
          </button>
        </section>
      ) : (
        <div className="mt-6 space-y-8">
          {groups.map(([month, list]) => (
            <section key={month} aria-labelledby={`m-${month}`}>
              <h2 id={`m-${month}`} className="mb-2 text-sm font-semibold text-musgo">
                {monthLabel(month)}
              </h2>
              <ul className="space-y-2" data-testid="order-list">
                <AnimatePresence initial={false}>
                  {list.map((o) => (
                    <OrderRow key={o.id} order={o} />
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}

function OrderRow({ order }: { order: Order }) {
  const reduce = useReducedMotion();
  const cancel = useCancelOrder();
  const [open, setOpen] = useState(false);
  const live = useLiveQuote(order.status === 'PENDING' ? order.ticker : undefined);
  const buy = order.side === 'BUY';
  const st = STATUS[order.status];
  // a nota (cifrada) fica na operação gerada pela ordem
  const { data: trade } = useQuery({
    queryKey: ['trade', order.tradeId],
    queryFn: () => api.trade(order.tradeId!),
    enabled: open && !!order.tradeId,
  });
  const price = order.filledPriceCents ?? order.limitPriceCents ?? 0;
  const distance = live && order.limitPriceCents ? ((order.limitPriceCents - live.priceCents) / live.priceCents) * 100 : null;

  return (
    <motion.li
      layout={!reduce}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, x: -60 }}
      className="overflow-hidden rounded-2xl border border-linha bg-folha"
      data-testid="order-row"
    >
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left sm:gap-4">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-xs font-bold ${buy ? 'bg-alta/12 text-alta' : 'bg-baixa/12 text-baixa'}`}
          aria-hidden
        >
          {buy ? 'C' : 'V'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-bold">
              {buy ? 'Compra' : 'Venda'} de {order.ticker}
            </span>
            <span className={`selo ${st.cls}`}>{st.label}</span>
          </span>
          <span className="num block text-xs text-musgo">
            {dateTimeLabel(order.filledAt ?? order.createdAt)} · {qty(order.quantity)} × {brl(price)} · {order.type === 'MARKET' ? 'a mercado' : 'limitada'}
          </span>
        </span>
        <span className={`num text-right font-semibold ${order.status === 'CANCELLED' || order.status === 'REJECTED' ? 'text-musgo line-through' : ''}`}>
          {brl(order.totalCents)}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-linha bg-papel/60">
            <div className="grid gap-3 px-4 py-3 text-sm">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
                <div>
                  <dt className="text-xs text-musgo">{order.status === 'FILLED' ? 'Preço executado' : 'Preço limite'}</dt>
                  <dd className="num font-semibold">{brl(price)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-musgo">Taxas B3</dt>
                  <dd className="num font-semibold">{brl(order.feesCents)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-musgo">Enviada em</dt>
                  <dd className="num font-semibold">{dateTimeLabel(order.createdAt)}</dd>
                </div>
                {live && distance !== null && (
                  <div>
                    <dt className="text-xs text-musgo">Preço agora</dt>
                    <dd className="num font-semibold">
                      {brl(live.priceCents)} <span className="text-xs text-musgo">({pctSigned(distance)} até o limite)</span>
                    </dd>
                  </div>
                )}
              </dl>
              {order.rejectReason && <p className="text-baixa">{order.rejectReason}</p>}
              {trade?.note && <p className="text-musgo">Nota privada: {trade.note}</p>}
              <div className="flex flex-wrap gap-2">
                <Link to={`/ativo/${order.ticker}`} className="botao-secundario">
                  Ver {order.ticker}
                </Link>
                {order.status === 'PENDING' && (
                  <button type="button" className="botao-secundario border-baixa/40 text-baixa" onClick={() => cancel.mutate(order.id)} disabled={cancel.isPending}>
                    Cancelar ordem
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
