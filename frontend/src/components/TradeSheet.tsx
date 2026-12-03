import type { TradePrefill } from '../context/TradeSheetContext';
import { OrderTicket } from './OrderTicket';
import { Sheet } from './Sheet';

/** Boleta em sheet (mobile e atalhos globais). Na página do ativo, a boleta fica embutida no desktop. */
export default function TradeSheet({ prefill, onClose }: { prefill: TradePrefill; onClose(): void }) {
  return (
    <Sheet title="Negociar" subtitle="Ordens executadas com cotações reais da B3 (com atraso)" onClose={onClose} testId="trade-sheet">
      <OrderTicket ticker={prefill.ticker} side={prefill.side} lockTicker={!!prefill.ticker} onClose={onClose} />
    </Sheet>
  );
}
