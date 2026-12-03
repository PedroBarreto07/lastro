import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuote, useMarket } from '../context/MarketContext';
import { useTradeSheet } from '../context/TradeSheetContext';
import { useAssetDetail, useBalance, useOrders, usePlaceOrder, useSummary } from '../hooks/usePortfolio';
import { ApiError } from '../lib/api';
import { b3Fees, brl, centsToInput, maskCurrency, maxAffordable, parseBrlToCents, pctSigned, qty } from '../lib/format';
import { marketSession } from '../lib/session';
import type { Order, OrderType, Side } from '../lib/types';
import { HoldToConfirm } from './HoldToConfirm';
import { Segmented } from './Segmented';
import { TickerCombobox } from './TickerCombobox';

export interface OrderTicketProps {
  ticker?: string;
  side?: Side;
  /** o ativo vem da página e não pode ser trocado */
  lockTicker?: boolean;
  /** chamado ao concluir (ex.: fechar o sheet) */
  onClose?(): void;
  compact?: boolean;
}

type Step = 'form' | 'review' | 'done';

/**
 * Boleta de negociação:
 *  1. escolhe lado, tipo (a mercado / limitada), quantidade e preço — com saldo,
 *     posição livre, taxas e lote padrão × fracionário calculados ao vivo
 *  2. revisa a ordem (venda exige segurar para confirmar)
 *  3. vê o resultado (executada ou aberta aguardando o preço)
 * O servidor revalida tudo; se recusar, a mensagem dele volta para a boleta.
 */
export function OrderTicket({ ticker: initialTicker = '', side: initialSide = 'BUY', lockTicker, onClose, compact }: OrderTicketProps) {
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const { watch } = useMarket();
  const { openMoney } = useTradeSheet();
  const place = usePlaceOrder();
  // ids únicos: a boleta pode existir duas vezes na página (embutida + sheet)
  const uid = useId();
  const ids = { qty: `${uid}-qty`, limit: `${uid}-limit`, note: `${uid}-note` };
  const [step, setStep] = useState<Step>('form');
  const [side, setSide] = useState<Side>(initialSide);
  const [type, setType] = useState<OrderType>('MARKET');
  const [ticker, setTicker] = useState(initialTicker);
  const [quantity, setQuantity] = useState('');
  const [limit, setLimit] = useState('');
  const [note, setNote] = useState('');
  const [serverError, setServerError] = useState<string | null>(null);
  const [result, setResult] = useState<Order | null>(null);

  useEffect(() => setSide(initialSide), [initialSide]);
  useEffect(() => {
    if (lockTicker) setTicker(initialTicker);
  }, [initialTicker, lockTicker]);
  useEffect(() => (ticker ? watch([ticker]) : undefined), [ticker, watch]);

  const quote = useLiveQuote(ticker || undefined);
  const { data: detail } = useAssetDetail(ticker || null);
  const { data: balance } = useBalance();
  const { data: summary } = useSummary();
  const { data: pending } = useOrders('PENDING');

  const livePrice = quote?.priceCents ?? detail?.quote.priceCents ?? 0;

  const qtyNum = Number(quantity) || 0;
  const limitCents = parseBrlToCents(limit) ?? 0;
  const price = type === 'MARKET' ? livePrice : limitCents;
  const gross = price * qtyNum;
  const fees = b3Fees(gross);
  const total = side === 'BUY' ? gross + fees : gross - fees;

  const available = balance?.availableCents ?? 0;
  const held = summary?.positions.find((p) => p.ticker === ticker)?.quantity ?? 0;
  const reservedSell = (pending ?? []).filter((o) => o.ticker === ticker && o.side === 'SELL').reduce((a, o) => a + o.quantity, 0);
  const freeShares = Math.max(0, held - reservedSell);
  const maxQty = side === 'BUY' ? maxAffordable(available, price) : freeShares;
  const session = marketSession();

  const problem = useMemo((): { text: string; deposit?: number } | null => {
    if (!ticker) return { text: 'Escolha um ativo' };
    if (!price) return { text: type === 'LIMIT' ? 'Informe o preço limite' : 'Aguardando cotação…' };
    if (qtyNum < 1) return { text: 'Informe a quantidade' };
    if (side === 'BUY' && total > available) {
      return {
        text: `Saldo insuficiente: a ordem custa ${brl(total)} e você tem ${brl(Math.max(0, available))} disponível.`,
        deposit: total - Math.max(0, available),
      };
    }
    if (side === 'SELL' && held === 0) return { text: `Você não tem ${ticker} em carteira para vender.` };
    if (side === 'SELL' && qtyNum > freeShares) {
      return {
        text: `Você tem ${qty(freeShares)} ${ticker} disponíveis${reservedSell ? ` (${qty(reservedSell)} em ordens de venda abertas)` : ''}.`,
      };
    }
    return null;
  }, [ticker, price, type, qtyNum, side, total, available, held, freeShares, reservedSell]);

  const reset = () => {
    setStep('form');
    setQuantity('');
    setNote('');
    setServerError(null);
    setResult(null);
    place.reset();
  };

  const submit = () => {
    setServerError(null);
    place.mutate(
      { ticker, side, type, quantity: qtyNum, limitPriceCents: type === 'LIMIT' ? limitCents : undefined, note: note.trim() || undefined },
      {
        onSuccess: (order) => {
          setResult(order);
          setStep('done');
        },
        onError: (err) => {
          setServerError(err instanceof ApiError ? err.message : 'Não foi possível enviar a ordem');
          setStep('form');
        },
      },
    );
  };

  const onReview = (e: FormEvent) => {
    e.preventDefault();
    if (!problem) setStep('review');
  };

  const lot = Math.floor(qtyNum / 100) * 100;
  const fractional = qtyNum % 100;
  const distance = type === 'LIMIT' && livePrice && limitCents ? ((limitCents - livePrice) / livePrice) * 100 : 0;
  const willRest = type === 'LIMIT' && livePrice > 0 && (side === 'BUY' ? limitCents < livePrice : limitCents > livePrice);
  const sideWord = side === 'BUY' ? 'compra' : 'venda';
  const slide = reduce ? {} : { initial: { opacity: 0, x: 24 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -24 } };

  return (
    <div className="relative" data-testid="order-ticket">
      <AnimatePresence mode="wait" initial={false}>
        {step === 'form' && (
          <motion.form key="form" {...slide} transition={{ duration: 0.18 }} onSubmit={onReview} className="grid gap-4" noValidate>
            <Segmented
              block
              label="Compra ou venda"
              value={side}
              onChange={(v) => {
                setSide(v);
                setServerError(null);
              }}
              options={[
                { value: 'BUY', label: 'Comprar', activeClass: 'bg-alta' },
                { value: 'SELL', label: 'Vender', activeClass: 'bg-baixa' },
              ]}
            />

            {!lockTicker && <TickerCombobox value={ticker} onChange={(t) => setTicker(t)} />}

            <div className="flex items-center justify-between gap-3 rounded-2xl bg-papel px-4 py-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-bold">{ticker || '—'}</span>
                <span className="block truncate text-xs text-musgo">{detail?.name ?? 'Selecione um ativo'}</span>
              </span>
              <span className="text-right">
                <span className="num block font-bold" aria-live="polite">
                  {livePrice ? brl(livePrice) : '—'}
                </span>
                {quote && (
                  <span className={`num block text-xs font-semibold ${quote.changePct >= 0 ? 'text-alta' : 'text-baixa'}`}>{pctSigned(quote.changePct)}</span>
                )}
              </span>
            </div>

            <Segmented
              block
              size="sm"
              label="Tipo de ordem"
              value={type}
              onChange={(v) => {
                setType(v);
                // a limitada começa no preço atual
                if (v === 'LIMIT' && !limit && livePrice) setLimit(centsToInput(livePrice));
              }}
              options={[
                { value: 'MARKET', label: 'A mercado', title: 'Executa agora pelo melhor preço disponível' },
                { value: 'LIMIT', label: 'Limitada', title: 'Executa só no preço escolhido ou melhor' },
              ]}
            />

            {type === 'LIMIT' && (
              <div>
                <label htmlFor={ids.limit} className="rotulo">
                  Preço limite
                </label>
                <div className="flex items-center gap-2">
                  <Stepper label="Diminuir preço" onClick={() => setLimit(centsToInput(Math.max(1, limitCents - 1)))}>
                    −
                  </Stepper>
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-musgo">R$</span>
                    <input
                      id={ids.limit}
                      inputMode="decimal"
                      className="campo num pl-10 text-right text-lg font-semibold"
                      value={limit}
                      onChange={(e) => setLimit(maskCurrency(e.target.value))}
                    />
                  </div>
                  <Stepper label="Aumentar preço" onClick={() => setLimit(centsToInput(limitCents + 1))}>
                    +
                  </Stepper>
                </div>
                {livePrice > 0 && limitCents > 0 && (
                  <p className="mt-1.5 text-xs text-musgo">
                    {pctSigned(distance)} do preço atual ·{' '}
                    {willRest
                      ? `fica aberta até o preço ${side === 'BUY' ? 'cair' : 'subir'} a ${brl(limitCents)}`
                      : 'executa na hora pelo preço atual (igual ou melhor)'}
                  </p>
                )}
              </div>
            )}

            <div>
              <div className="flex items-baseline justify-between">
                <label htmlFor={ids.qty} className="rotulo">
                  Quantidade
                </label>
                <span className="text-xs text-musgo">
                  {side === 'BUY' ? 'Cabem até ' : 'Disponível: '}
                  <button
                    type="button"
                    className="num font-semibold text-tinta underline-offset-2 hover:underline disabled:text-musgo disabled:no-underline"
                    disabled={maxQty === 0}
                    onClick={() => setQuantity(String(maxQty))}
                  >
                    {qty(maxQty)}
                  </button>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Stepper label="Diminuir quantidade" onClick={() => setQuantity(String(Math.max(0, qtyNum - (qtyNum > 100 ? 100 : 1))))}>
                  −
                </Stepper>
                <input
                  id={ids.qty}
                  inputMode="numeric"
                  className="campo num flex-1 text-center text-lg font-semibold"
                  value={quantity}
                  placeholder="0"
                  onChange={(e) => setQuantity(e.target.value.replace(/\D/g, '').slice(0, 7))}
                />
                <Stepper label="Aumentar quantidade" onClick={() => setQuantity(String(qtyNum + (qtyNum >= 100 ? 100 : 1)))}>
                  +
                </Stepper>
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {[0.25, 0.5, 0.75, 1].map((f) => (
                  <button
                    key={f}
                    type="button"
                    disabled={maxQty === 0}
                    onClick={() => setQuantity(String(Math.max(1, Math.floor(maxQty * f))))}
                    className="min-h-9 rounded-xl border border-linha text-xs font-semibold text-musgo transition-colors hover:border-grafite/30 hover:text-grafite disabled:opacity-40"
                  >
                    {f === 1 ? 'Máx' : `${f * 100}%`}
                  </button>
                ))}
              </div>
              {qtyNum > 0 && (
                <p className="mt-1.5 text-xs text-musgo">
                  {lot > 0 && fractional > 0
                    ? `${qty(lot)} no lote padrão + ${fractional} no fracionário (${ticker}F)`
                    : fractional > 0
                      ? `Mercado fracionário (${ticker}F) — lote padrão é de 100`
                      : `${qty(qtyNum / 100)} lote${qtyNum >= 200 ? 's' : ''} padrão`}
                </p>
              )}
            </div>

            {!compact && (
              <details className="group text-sm">
                <summary className="cursor-pointer list-none text-musgo hover:text-grafite">
                  <span className="mr-1 inline-block transition-transform group-open:rotate-90">›</span> Nota privada (opcional, cifrada)
                </summary>
                <label htmlFor={ids.note} className="sr-only">
                  Nota privada
                </label>
                <textarea
                  id={ids.note}
                  className="campo mt-2 min-h-16 resize-y"
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Por que você está fazendo esta operação?"
                />
              </details>
            )}

            <dl className="grid gap-1.5 rounded-2xl bg-papel px-4 py-3 text-sm">
              <Row k={type === 'MARKET' ? 'Preço estimado' : 'Preço limite'} v={price ? brl(price) : '—'} />
              <Row k="Valor bruto" v={brl(gross)} />
              <Row k="Emolumentos B3 (0,03%)" v={`${side === 'BUY' ? '+' : '−'} ${brl(fees)}`} />
              <Row k="Corretagem" v="R$ 0,00" />
              <div className="my-1 border-t border-linha" />
              <Row k={side === 'BUY' ? 'Total a pagar' : 'Você recebe'} v={brl(total)} strong />
              <Row
                k={side === 'BUY' ? 'Saldo disponível após' : 'Saldo após a venda'}
                v={brl(side === 'BUY' ? available - total : available + total)}
                tone={side === 'BUY' && total > available ? 'baixa' : undefined}
              />
            </dl>

            {session.phase !== 'open' && (
              <p className="flex gap-2 rounded-xl border border-aviso/30 bg-aviso/10 px-3 py-2 text-xs text-grafite">
                <span aria-hidden>⏱</span>
                <span>
                  {session.label} ({session.detail}). No simulador, a ordem a mercado executa pelo último preço; a limitada espera o preço.
                </span>
              </p>
            )}

            <AnimatePresence>
              {(serverError || (problem && qtyNum > 0)) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  role="alert"
                  className="overflow-hidden"
                >
                  <div className="rounded-xl border border-baixa/40 bg-baixa/10 px-3 py-2 text-sm text-grafite">
                    {serverError ?? problem?.text}
                    {!serverError && problem?.deposit ? (
                      <button type="button" className="ml-1 font-semibold text-tinta underline" onClick={() => openMoney('deposit', Math.ceil(problem.deposit! / 100) * 100)}>
                        Depositar {brl(Math.ceil(problem.deposit / 100) * 100)}
                      </button>
                    ) : null}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button type="submit" className={`${side === 'BUY' ? 'botao-compra' : 'botao-venda'} w-full`} disabled={!!problem}>
              Revisar {sideWord}
            </button>
          </motion.form>
        )}

        {step === 'review' && (
          <motion.div key="review" {...slide} transition={{ duration: 0.18 }} className="grid gap-4">
            <div className="text-center">
              <p className="text-sm text-musgo">Confira sua ordem</p>
              <p className="mt-1 text-2xl font-extrabold">
                {side === 'BUY' ? 'Comprar' : 'Vender'} {qty(qtyNum)} {ticker}
              </p>
              <p className="text-sm text-musgo">{type === 'MARKET' ? 'A mercado, pelo melhor preço agora' : `Limitada a ${brl(limitCents)}`}</p>
            </div>
            <dl className="grid gap-1.5 rounded-2xl bg-papel px-4 py-3 text-sm">
              <Row k="Ativo" v={detail?.name ?? ticker} />
              <Row k="Quantidade" v={qty(qtyNum)} />
              <Row k={type === 'MARKET' ? 'Preço estimado' : 'Preço limite'} v={brl(price)} />
              <Row k="Taxas B3" v={brl(fees)} />
              <div className="my-1 border-t border-linha" />
              <Row k={side === 'BUY' ? 'Total' : 'Líquido'} v={brl(total)} strong />
            </dl>
            {type === 'MARKET' && <p className="text-center text-xs text-musgo">O preço final pode variar alguns centavos até a execução.</p>}
            {side === 'BUY' ? (
              <button type="button" className="botao-compra w-full" onClick={submit} disabled={place.isPending} data-testid="confirm-buy">
                {place.isPending ? 'Enviando…' : `Confirmar compra de ${brl(total)}`}
              </button>
            ) : (
              <HoldToConfirm onConfirm={submit} label={place.isPending ? 'Enviando…' : 'Segure para confirmar a venda'} disabled={place.isPending} testId="hold-sell" />
            )}
            <button type="button" className="botao-secundario" onClick={() => setStep('form')}>
              Voltar e editar
            </button>
          </motion.div>
        )}

        {step === 'done' && result && (
          <motion.div key="done" {...slide} transition={{ duration: 0.2 }} className="grid gap-4 text-center" role="status">
            <SuccessMark pending={result.status === 'PENDING'} />
            <div>
              <p className="text-xl font-extrabold">
                {result.status === 'PENDING' ? 'Ordem enviada' : side === 'BUY' ? 'Compra executada!' : 'Venda executada!'}
              </p>
              <p className="mt-1 text-sm text-musgo">
                {result.status === 'PENDING'
                  ? `${side === 'BUY' ? 'Compra' : 'Venda'} de ${qty(result.quantity)} ${result.ticker} aguardando ${brl(result.limitPriceCents ?? 0)}. Você será avisado quando executar.`
                  : `${qty(result.quantity)} ${result.ticker} a ${brl(result.filledPriceCents ?? 0)} · ${side === 'BUY' ? 'total' : 'líquido'} ${brl(result.totalCents)}`}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="botao-secundario min-h-12" onClick={reset}>
                Nova ordem
              </button>
              <button
                type="button"
                className="botao-primario"
                onClick={() => {
                  onClose?.();
                  navigate(result.status === 'PENDING' ? '/ordens?status=PENDING' : '/');
                }}
              >
                {result.status === 'PENDING' ? 'Ver ordens' : 'Ver carteira'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Row({ k, v, strong, tone }: { k: string; v: string; strong?: boolean; tone?: 'baixa' }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-musgo">{k}</dt>
      <dd className={`num text-right ${strong ? 'text-lg font-extrabold' : 'font-semibold'} ${tone === 'baixa' ? 'text-baixa' : ''}`}>{v}</dd>
    </div>
  );
}

function Stepper({ children, label, onClick }: { children: string; label: string; onClick(): void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-linha bg-folha text-xl font-semibold text-musgo transition-colors hover:text-grafite active:scale-95"
    >
      {children}
    </button>
  );
}

/** Check desenhado (executada) ou relógio pulsando (ordem aberta). */
export function SuccessMark({ pending }: { pending?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${pending ? 'bg-aviso/15 text-aviso' : 'bg-alta/15 text-alta'}`}
      initial={reduce ? false : { scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 380, damping: 18 }}
      aria-hidden
    >
      <svg viewBox="0 0 48 48" className="h-11 w-11" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
        {pending ? (
          <>
            <circle cx="24" cy="24" r="16" opacity=".35" />
            <motion.path d="M24 14v10l7 4" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.15 }} />
          </>
        ) : (
          <motion.path d="M13 25l7 7 15-16" initial={reduce ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.15, ease: 'easeOut' }} />
        )}
      </svg>
    </motion.div>
  );
}
