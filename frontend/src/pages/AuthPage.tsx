import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Logo } from '../components/layout/Header';
import { ThemeToggle } from '../components/ThemeToggle';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { MagneticButton } from '../components/MagneticButton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../lib/api';

type Mode = 'login' | 'register';

// Linha decorativa do herói (patrimônio fictício subindo com volatilidade)
const HERO = 'M0,150 L40,138 L80,144 L120,120 L160,126 L200,98 L240,108 L280,84 L320,92 L360,66 L400,74 L440,48 L480,40';

export default function AuthPage() {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(name, email, password);
      toast.show(mode === 'login' ? 'Bem-vindo de volta' : 'Conta criada', 'success');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Algo deu errado. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main id="conteudo" className="mx-auto grid min-h-dvh max-w-6xl items-center gap-10 px-5 py-10 md:grid-cols-[1.15fr_1fr] md:px-8">
      <section aria-labelledby="hero-title">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
            <Logo className="h-8 w-8" />
            Lastro
          </span>
          <ThemeToggle />
        </div>
        <h1 id="hero-title" className="mt-8 max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight md:text-5xl">
          Invista na B3 de verdade, com dinheiro de mentira.
        </h1>
        <p className="mt-5 max-w-lg text-lg text-musgo">
          Uma corretora simulada com cotações reais: deposite, compre e venda qualquer ação, FII ou ETF, analise o gráfico desde a
          estreia na bolsa e veja o imposto de cada mês apurado.
        </p>
        <ul className="mt-6 flex max-w-lg flex-wrap gap-2 text-sm">
          {['Cotações reais da B3', 'Ordens a mercado e limitadas', 'Gráfico desde o IPO', 'IR e DARF calculados'].map((f) => (
            <li key={f} className="rounded-full border border-linha bg-folha px-3 py-1 font-semibold text-musgo">
              {f}
            </li>
          ))}
        </ul>
        <svg viewBox="0 0 480 170" className="mt-8 w-full max-w-lg text-tinta" aria-hidden>
          <path d={`${HERO} L480,170 L0,170 Z`} fill="currentColor" opacity="0.08" />
          <motion.path
            d={HERO}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
          />
          <motion.circle
            cx="480"
            cy="40"
            r="6"
            className="fill-folha"
            stroke="currentColor"
            strokeWidth="3"
            initial={reduce ? false : { scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 1.6, type: 'spring', stiffness: 400, damping: 15 }}
          />
        </svg>
      </section>

      <section aria-label={mode === 'login' ? 'Entrar' : 'Criar conta'} className="cartao w-full p-6 md:p-8">
        <div role="tablist" aria-label="Acesso" className="mb-6 grid grid-cols-2 rounded-full bg-realce p-1">
          {(['login', 'register'] as Mode[]).map((m) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={mode === m}
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className="relative min-h-11 rounded-full text-sm font-semibold"
            >
              {mode === m && (
                <motion.span layoutId="auth-tab" className="absolute inset-0 rounded-full bg-grafite" transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 35 }} />
              )}
              <span className={`relative ${mode === m ? 'text-papel' : 'text-musgo'}`}>{m === 'login' ? 'Entrar' : 'Criar conta'}</span>
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <AnimatePresence initial={false}>
            {mode === 'register' && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <label htmlFor="name" className="rotulo">
                  Nome
                </label>
                <input id="name" className="campo" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              </motion.div>
            )}
          </AnimatePresence>
          <div>
            <label htmlFor="email" className="rotulo">
              E-mail
            </label>
            <input id="email" type="email" className="campo" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="password" className="rotulo">
              Senha
            </label>
            <input
              id="password"
              type="password"
              className="campo"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              aria-describedby={mode === 'register' ? 'password-hint' : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {mode === 'register' && (
              <p id="password-hint" className="mt-1.5 text-xs text-musgo">
                Mínimo de 8 caracteres, com maiúscula, minúscula e número.
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className="rounded-xl border border-baixa/40 bg-baixa/5 px-4 py-3 text-sm text-baixa">
              {error}
            </p>
          )}
          <MagneticButton type="submit" className="botao-primario mt-2" disabled={busy}>
            {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
          </MagneticButton>
          {mode === 'login' && (
            <button
              type="button"
              className="text-sm text-musgo underline underline-offset-4 hover:text-grafite"
              onClick={() => {
                setEmail('demo@lastro.dev');
                setPassword('Demo@2026');
              }}
            >
              Preencher com a conta demo
            </button>
          )}
        </form>
      </section>
    </main>
  );
}
