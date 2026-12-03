/** Cor fixa por setor — a mesma em todos os gráficos e legendas. */
const COLORS: Record<string, string> = {
  Financeiro: '#2B37C8',
  Energia: '#D97F22',
  'Utilidade Pública': '#23928A',
  'Mineração e Siderurgia': '#8A6A4C',
  'Bens Industriais': '#7C4DB8',
  Consumo: '#C24D85',
  Varejo: '#C99A12',
  Saúde: '#3F8FD9',
  Tecnologia: '#1F6F80',
  Telecomunicações: '#8C9A2E',
  'Fundos Imobiliários': '#B05A35',
  ETFs: '#6B7280',
  Imobiliário: '#9C5B8F',
  Outros: '#94A3B8',
};

export function sectorColor(sector: string): string {
  return COLORS[sector] ?? '#94A3B8';
}

export const ALL_SECTORS = Object.keys(COLORS);
