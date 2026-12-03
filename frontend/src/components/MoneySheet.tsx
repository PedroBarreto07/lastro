import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useBalance, useDeposit, useWithdraw } from '../hooks/usePortfolio';
import { brl, centsToInput, maskCurrency, parseBrlToCents } from '../lib/format';
import { SuccessMark } from './OrderTicket';
import { Sheet } from './Sheet';

export type MoneyKind = 'deposit' | 'withdraw';

const QUICK = [100_000, 500_000, 1_000_000, 5_000_000];
const MAX = 100_000_000;
const PIX_STEPS = ['Gerando cobrança Pix…', 'Aguardando pagamento…', 'Pagamento confirmado'];

/**
 * Depósito (Pix simulado) e saque da conta da corretora.
 * O dinheiro é fictício: serve para operar no simulador.
 */
export default function MoneySheet({ kind, initialCents, onClose }: { kind: MoneyKind; initialCents?: number; onClose(): void }) {
  const reduce = useReducedMotion();
  const { data: balance } = useBalance();
  const deposit = useDeposit();
  const withdraw = useWithdraw();
  const [amount, setAmount] = useState(initialCents ? centsToInput(initialCents) : '');
  const [phase, setPhase] = useState<'form' | 'processing' | 'done'>('form');
  const [pixStep, setPixStep] = useState(0);
  const mutation = kind === 'deposit' ? deposit : withdraw;

  const cents = parseBrlToCents(amount) ?? 0;
  const available = Math.max(0, balance?.availableCents ?? 0);
  const error = useMemo(() => {
    if (!cents) return null;
    if (cents < 100) return 'O valor mínimo é R$ 1,00';
    if (cents > MAX) return 'O valor máximo por movimentação é R$ 1.000.000,00';
    if (kind === 'withdraw' && cents > available) return `Você tem ${brl(available)} disponível para saque`;
    return null;
  }, [cents, kind, available]);

  // animação do Pix enquanto o servidor confirma (mínimo de ~1,8 s para dar para ler)
  useEffect(() => {
    if (phase !== 'processing') return;
    const timers = [window.setTimeout(() => setPixStep(1), 700), window.setTimeout(() => setPixStep(2), 1500)];
    return () => timers.forEach(clearTimeout);
  }, [phase]);
  useEffect(() => {
    if (phase === 'processing' && mutation.isSuccess && pixStep === 2) {
      const t = window.setTimeout(() => setPhase('done'), 450);
      return () => clearTimeout(t);
    }
    if (phase === 'processing' && mutation.isError) setPhase('form');
  }, [phase, mutation.isSuccess, mutation.isError, pixStep]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!cents || error) return;
    setPixStep(kind === 'deposit' ? 0 : 2);
    setPhase('processing');
    mutation.mutate(cents);
  };

  const title = kind === 'deposit' ? 'Depositar' : 'Sacar';

  return (
    <Sheet
      title={title}
      subtitle={kind === 'deposit' ? 'Pix simulado: o dinheiro é fictício e cai na hora' : 'Resgate do saldo disponível para sua conta bancária'}
      onClose={onClose}
      testId="money-sheet"
    >
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'form' && (
          <motion.form key="form" onSubmit={submit} className="grid gap-4" noValidate exit={reduce ? { opacity: 0 } : { opacity: 0, x: -20 }}>
            <div className="rounded-2xl bg-papel px-4 py-3 text-sm">
              <span className="text-musgo">{kind === 'deposit' ? 'Saldo em conta' : 'Disponível para saque'}</span>
              <span className="num sensivel float-right font-bold">{brl(kind === 'deposit' ? balance?.cashCents ?? 0 : available)}</span>
            </div>

            <div>
              <label htmlFor="amount" className="rotulo">
                Valor
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-xl font-semibold text-musgo">R$</span>
                <input
                  id="amount"
                  inputMode="numeric"
                  autoFocus
                  className="campo num py-4 pl-14 text-3xl font-extrabold"
                  placeholder="0,00"
                  value={amount}
                  onChange={(e) => setAmount(maskCurrency(e.target.value))}
                  aria-describedby="amount-hint"
                />
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {kind === 'deposit'
                  ? QUICK.map((q) => (
                      <button key={q} type="button" className="botao-secundario min-h-9 px-3 text-xs" onClick={() => setAmount(centsToInput(q))}>
                        {brl(q).replace(',00', '')}
                      </button>
                    ))
                  : [0.25, 0.5, 1].map((f) => (
                      <button
                        key={f}
                        type="button"
                        className="botao-secundario min-h-9 px-3 text-xs"
                        disabled={available < 100}
                        onClick={() => setAmount(centsToInput(Math.floor(available * f)))}
                      >
                        {f === 1 ? 'Tudo' : `${f * 100}%`}
                      </button>
                    ))}
              </div>
              <p id="amount-hint" className={`mt-2 min-h-5 text-sm ${error ? 'text-baixa' : 'text-musgo'}`} role={error ? 'alert' : undefined}>
                {error ?? (kind === 'deposit' ? 'Mínimo de R$ 1,00 e máximo de R$ 1 milhão por depósito.' : 'Ordens de compra abertas reservam parte do saldo.')}
              </p>
            </div>

            <button type="submit" className={kind === 'deposit' ? 'botao-compra w-full' : 'botao-primario w-full'} disabled={!cents || !!error}>
              {kind === 'deposit' ? `Depositar ${cents ? brl(cents) : ''}` : `Sacar ${cents ? brl(cents) : ''}`}
            </button>
          </motion.form>
        )}

        {phase === 'processing' && (
          <motion.div key="proc" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid place-items-center gap-5 py-6 text-center" role="status">
            {kind === 'deposit' ? <PixCode /> : <div className="h-16 w-16 animate-spin rounded-full border-4 border-linha border-t-tinta" aria-hidden />}
            <div>
              <p className="num text-2xl font-extrabold">{brl(cents)}</p>
              <ol className="mt-3 space-y-1 text-sm">
                {(kind === 'deposit' ? PIX_STEPS : ['Processando resgate…']).map((s, i) => (
                  <li key={s} className={`flex items-center justify-center gap-2 transition-opacity ${i <= pixStep ? 'opacity-100' : 'opacity-30'}`}>
                    <span aria-hidden className={`h-2 w-2 rounded-full ${i < pixStep || (i === 2 && mutation.isSuccess) ? 'bg-alta' : 'animate-pulso bg-tinta'}`} />
                    {s}
                  </li>
                ))}
              </ol>
            </div>
          </motion.div>
        )}

        {phase === 'done' && (
          <motion.div key="done" initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="grid gap-4 py-2 text-center" role="status">
            <SuccessMark />
            <div>
              <p className="text-xl font-extrabold">{kind === 'deposit' ? 'Depósito confirmado!' : 'Saque solicitado!'}</p>
              <p className="mt-1 text-sm text-musgo">
                {brl(cents)} {kind === 'deposit' ? 'já estão disponíveis para investir.' : 'saíram da sua conta na corretora.'}
              </p>
            </div>
            <div className="rounded-2xl bg-papel px-4 py-3 text-sm">
              <span className="text-musgo">Novo saldo disponível</span>
              <span className="num sensivel float-right font-bold">{brl(mutation.data?.availableCents ?? 0)}</span>
            </div>
            <button type="button" className="botao-primario w-full" onClick={onClose}>
              Concluir
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </Sheet>
  );
}

/** "QR code" decorativo (padrão pseudoaleatório fixo) — não é um Pix de verdade. */
function PixCode() {
  const cells = useMemo(() => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: 21 * 21 }, (_, i) => {
      const x = i % 21;
      const y = Math.floor(i / 21);
      const finder = (cx: number, cy: number) => x >= cx && x < cx + 7 && y >= cy && y < cy + 7;
      if (finder(0, 0) || finder(14, 0) || finder(0, 14)) {
        const lx = x % 14 === x ? x : x - 14;
        const ly = y % 14 === y ? y : y - 14;
        const edge = lx === 0 || lx === 6 || ly === 0 || ly === 6;
        const core = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
        return edge || core;
      }
      return rand() > 0.52;
    });
  }, []);
  return (
    <div className="relative rounded-2xl bg-white p-3 shadow-folha" aria-hidden>
      <svg viewBox="0 0 21 21" className="h-36 w-36" shapeRendering="crispEdges">
        {cells.map((on, i) => (on ? <rect key={i} x={i % 21} y={Math.floor(i / 21)} width="1" height="1" fill="#16211C" /> : null))}
      </svg>
      <motion.span
        className="absolute inset-x-3 h-0.5 bg-[#2B37C8] shadow-[0_0_12px_2px_rgba(43,55,200,.6)]"
        initial={{ top: '12%' }}
        animate={{ top: ['12%', '88%', '12%'] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}
