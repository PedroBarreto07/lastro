import { motion, useReducedMotion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RollingNumber } from '../components/RollingNumber';
import { Segmented } from '../components/Segmented';
import { useTradeSheet } from '../context/TradeSheetContext';
import { useBalance, useStatement } from '../hooks/usePortfolio';
import { brl, brlSigned, dateTimeLabel, monthLabel } from '../lib/format';
import type { StatementEntry } from '../lib/types';

type Filter = 'ALL' | 'MONEY' | 'TRADES';

const KIND: Record<StatementEntry['kind'], { icon: string; cls: string; label: string }> = {
  DEPOSIT: { icon: '↓', cls: 'bg-alta/12 text-alta', label: 'Depósito' },
  WITHDRAWAL: { icon: '↑', cls: 'bg-realce text-musgo', label: 'Saque' },
  BUY: { icon: 'C', cls: 'bg-tinta/12 text-tinta', label: 'Compra' },
  SELL: { icon: 'V', cls: 'bg-baixa/12 text-baixa', label: 'Venda' },
};

export default function AccountPage() {
  const reduce = useReducedMotion();
  const { openMoney } = useTradeSheet();
  const { data: balance } = useBalance();
  const { data: entries, isLoading } = useStatement();
  const [filter, setFilter] = useState<Filter>('ALL');

  const groups = useMemo(() => {
    const list = (entries ?? []).filter((e) =>
      filter === 'ALL' ? true : filter === 'MONEY' ? e.kind === 'DEPOSIT' || e.kind === 'WITHDRAWAL' : e.kind === 'BUY' || e.kind === 'SELL',
    );
    const map = new Map<string, StatementEntry[]>();
    for (const e of list) {
      const m = e.at.slice(0, 7);
      map.set(m, [...(map.get(m) ?? []), e]);
    }
    return [...map.entries()];
  }, [entries, filter]);

  const monthFlow = (list: StatementEntry[]) => list.reduce((a, e) => a + e.amountCents, 0);

  return (
    <main id="conteudo" className="mx-auto max-w-4xl sensivel px-4 pb-32 pt-6 md:px-8 lg:pb-16">
      <h1 className="text-3xl font-extrabold tracking-tight">Extrato</h1>
      <p className="mt-1 text-musgo">Saldo da sua conta na corretora e cada lançamento: depósitos, saques e liquidação das ordens.</p>

      <section className="cartao mt-6 grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-end sm:p-6" aria-labelledby="saldo">
        <div>
          <h2 id="saldo" className="text-sm font-semibold text-musgo">
            Saldo em conta
          </h2>
          {balance ? (
            <RollingNumber value={brl(balance.cashCents)} raw={balance.cashCents} className="mt-1 text-4xl font-extrabold tracking-tight" label={`Saldo em conta: ${brl(balance.cashCents)}`} />
          ) : (
            <div className="mt-2 h-10 w-48 animate-pulse rounded-xl bg-linha" />
          )}
          {balance && (
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-musgo">Disponível</dt>
                <dd className="num font-bold">{brl(balance.availableCents)}</dd>
              </div>
              <div>
                <dt className="text-xs text-musgo">Em ordens abertas</dt>
                <dd className="num font-bold">
                  {balance.reservedCents > 0 ? (
                    <Link to="/ordens?status=PENDING" className="text-tinta underline-offset-2 hover:underline">
                      {brl(balance.reservedCents)}
                    </Link>
                  ) : (
                    brl(0)
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-musgo">Total depositado</dt>
                <dd className="num font-bold">{brl(balance.depositedCents)}</dd>
              </div>
              <div>
                <dt className="text-xs text-musgo">Total sacado</dt>
                <dd className="num font-bold">{brl(balance.withdrawnCents)}</dd>
              </div>
            </dl>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-col">
          <button type="button" className="botao-compra" onClick={() => openMoney('deposit')}>
            Depositar
          </button>
          <button type="button" className="botao-secundario min-h-12" onClick={() => openMoney('withdraw')} disabled={!balance || balance.availableCents <= 0}>
            Sacar
          </button>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Lançamentos</h2>
        <Segmented<Filter>
          size="sm"
          label="Filtrar lançamentos"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'ALL', label: 'Todos' },
            { value: 'MONEY', label: 'Depósitos e saques' },
            { value: 'TRADES', label: 'Operações' },
          ]}
        />
      </div>

      {isLoading ? (
        <div className="mt-4 space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-2xl bg-folha" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <section className="cartao mt-4 px-6 py-12 text-center">
          <h3 className="text-xl font-bold">Nenhum lançamento ainda</h3>
          <p className="mt-2 text-musgo">Faça um depósito para começar a investir.</p>
          <button type="button" className="botao-compra mt-5" onClick={() => openMoney('deposit')}>
            Fazer o primeiro depósito
          </button>
        </section>
      ) : (
        <div className="mt-4 space-y-6" data-testid="statement">
          {groups.map(([month, list]) => (
            <section key={month} aria-labelledby={`st-${month}`} className="cartao overflow-hidden">
              <header className="flex items-baseline justify-between border-b border-linha bg-papel/60 px-4 py-2.5">
                <h3 id={`st-${month}`} className="text-sm font-semibold">
                  {monthLabel(month)}
                </h3>
                <span className="num text-xs text-musgo">
                  Movimento do mês: <b className={monthFlow(list) >= 0 ? 'text-alta' : 'text-baixa'}>{brlSigned(monthFlow(list))}</b>
                </span>
              </header>
              <ul className="divide-y divide-linha">
                {list.map((e, i) => {
                  const k = KIND[e.kind];
                  return (
                    <motion.li
                      key={e.id}
                      initial={reduce ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: Math.min(i, 10) * 0.02 }}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold ${k.cls}`} aria-hidden>
                        {k.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {e.ticker ? (
                            <Link to={`/ativo/${e.ticker}`} className="hover:underline">
                              {e.description}
                            </Link>
                          ) : (
                            e.description
                          )}
                        </span>
                        <span className="num block text-xs text-musgo">
                          <span className="sr-only">{k.label}, </span>
                          {dateTimeLabel(e.at)}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className={`num block text-sm font-bold ${e.amountCents >= 0 ? 'text-alta' : 'text-grafite'}`}>{brlSigned(e.amountCents)}</span>
                        <span className="num block text-xs text-musgo">saldo {brl(e.balanceAfterCents)}</span>
                      </span>
                    </motion.li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
