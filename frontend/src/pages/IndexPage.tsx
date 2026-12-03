import { useEffect } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { ProChart } from '../components/charts/ProChart';
import { RollingNumber } from '../components/RollingNumber';
import { useLiveQuote, useMarket } from '../context/MarketContext';
import { indexValue, pctSigned, toneOf, toneText } from '../lib/format';

const INDEXES: Record<string, { name: string; unit: 'pts' | 'BRL'; about: string }> = {
  IBOV: { name: 'Ibovespa', unit: 'pts', about: 'Principal índice da B3: carteira teórica das ações mais negociadas.' },
  USDBRL: { name: 'Dólar comercial', unit: 'BRL', about: 'Cotação do dólar americano em reais (USD/BRL).' },
};

/** Gráfico completo de um índice de referência (não negociável). */
export default function IndexPage() {
  const navigate = useNavigate();
  const { ticker = '' } = useParams();
  const info = INDEXES[ticker.toUpperCase()];
  const { watch } = useMarket();
  const q = useLiveQuote(info ? ticker.toUpperCase() : undefined);
  useEffect(() => (info ? watch([ticker.toUpperCase()]) : undefined), [info, ticker, watch]);
  if (!info) return <Navigate to="/mercado" replace />;
  const t = ticker.toUpperCase();
  return (
    <main id="conteudo" className="mx-auto max-w-7xl px-4 pb-32 pt-4 md:px-8 lg:pb-16">
      <button type="button" onClick={() => navigate(-1)} className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-musgo hover:text-grafite">
        <span aria-hidden>←</span> Voltar
      </button>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{info.name}</h1>
          <p className="mt-1 max-w-xl text-sm text-musgo">{info.about} Índices servem de referência e não podem ser negociados diretamente — para isso existem ETFs como o BOVA11.</p>
        </div>
        {q && (
          <div className="sm:text-right">
            <RollingNumber value={indexValue(q.priceCents, info.unit)} raw={q.priceCents} className="text-4xl font-extrabold tracking-tight" />
            <p className={`num mt-1 font-semibold ${toneText[toneOf(q.changePct)]}`}>{pctSigned(q.changePct)} hoje</p>
          </div>
        )}
      </header>
      <section className="cartao mt-6 p-3 sm:p-5">
        <ProChart ticker={t} unit={info.unit === 'pts' ? 'pts' : 'BRL'} />
      </section>
    </main>
  );
}
