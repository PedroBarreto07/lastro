/**
 * Distribuição de um aporte segundo METAS DEFINIDAS PELO USUÁRIO.
 * É aritmética de alocação — não é recomendação de investimento.
 * Só sugere compras (não vende) e trabalha em centavos.
 */

export interface SectorValue {
  sector: string;
  valueCents: number;
}

export interface SectorTarget {
  sector: string;
  targetBps: number; // 10000 = 100%
}

export interface RebalanceRow {
  sector: string;
  currentCents: number;
  currentBps: number;
  targetBps: number;
  afterCents: number;
  afterBps: number;
  gapCents: number; // quanto falta (negativo = acima da meta)
  suggestedCents: number;
}

export interface RebalanceResult {
  totalCents: number;
  contributionCents: number;
  rows: RebalanceRow[];
}

const bps = (part: number, whole: number) => (whole > 0 ? Math.round((part * 10_000) / whole) : 0);

export function computeRebalance(
  holdings: SectorValue[],
  targets: SectorTarget[],
  contributionCents: number,
): RebalanceResult {
  const current = new Map<string, number>();
  for (const h of holdings) current.set(h.sector, (current.get(h.sector) ?? 0) + h.valueCents);
  const target = new Map(targets.map((t) => [t.sector, t.targetBps]));
  const sectors = [...new Set([...current.keys(), ...target.keys()])].sort();

  const total = [...current.values()].reduce((a, b) => a + b, 0);
  const after = total + contributionCents;

  const gaps = sectors.map((s) => {
    const desired = Math.round((after * (target.get(s) ?? 0)) / 10_000);
    return desired - (current.get(s) ?? 0);
  });
  const positiveGap = gaps.reduce((a, g) => a + Math.max(0, g), 0);

  const suggested = sectors.map((s, i) => {
    const gap = Math.max(0, gaps[i]);
    if (contributionCents <= 0 || positiveGap === 0) return 0;
    if (positiveGap <= contributionCents) {
      // cobre todas as lacunas; a sobra segue as metas
      const leftover = contributionCents - positiveGap;
      return gap + Math.floor((leftover * (target.get(s) ?? 0)) / 10_000);
    }
    return Math.floor((contributionCents * gap) / positiveGap);
  });

  // ajusta centavos de arredondamento no maior aporte sugerido
  const diff = contributionCents - suggested.reduce((a, b) => a + b, 0);
  if (contributionCents > 0 && diff !== 0 && suggested.some((v) => v > 0)) {
    const idx = suggested.indexOf(Math.max(...suggested));
    suggested[idx] += diff;
  }

  const rows = sectors.map((s, i) => {
    const cur = current.get(s) ?? 0;
    const aft = cur + suggested[i];
    return {
      sector: s,
      currentCents: cur,
      currentBps: bps(cur, total),
      targetBps: target.get(s) ?? 0,
      afterCents: aft,
      afterBps: bps(aft, after),
      gapCents: gaps[i],
      suggestedCents: suggested[i],
    };
  });

  return { totalCents: total, contributionCents, rows };
}
