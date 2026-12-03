/**
 * Catálogo de ativos da B3 usado pela aplicação.
 * `basePriceCents` é um preço de REFERÊNCIA FICTÍCIO para o provedor simulado
 * (com MARKET_DATA_PROVIDER=brapi os preços vêm da B3 via brapi.dev).
 */
export interface CatalogAsset {
  ticker: string;
  name: string;
  sector: string;
  type: 'ACAO' | 'FII' | 'ETF';
  basePriceCents: number;
}

export const CATALOG: CatalogAsset[] = [
  { ticker: 'PETR4', name: 'Petrobras PN', sector: 'Energia', type: 'ACAO', basePriceCents: 3_650 },
  { ticker: 'PRIO3', name: 'PRIO ON', sector: 'Energia', type: 'ACAO', basePriceCents: 4_120 },
  { ticker: 'VALE3', name: 'Vale ON', sector: 'Mineração e Siderurgia', type: 'ACAO', basePriceCents: 5_980 },
  { ticker: 'GGBR4', name: 'Gerdau PN', sector: 'Mineração e Siderurgia', type: 'ACAO', basePriceCents: 1_780 },
  { ticker: 'ITUB4', name: 'Itaú Unibanco PN', sector: 'Financeiro', type: 'ACAO', basePriceCents: 3_720 },
  { ticker: 'BBAS3', name: 'Banco do Brasil ON', sector: 'Financeiro', type: 'ACAO', basePriceCents: 2_460 },
  { ticker: 'BBDC4', name: 'Bradesco PN', sector: 'Financeiro', type: 'ACAO', basePriceCents: 1_590 },
  { ticker: 'B3SA3', name: 'B3 ON', sector: 'Financeiro', type: 'ACAO', basePriceCents: 1_310 },
  { ticker: 'WEGE3', name: 'WEG ON', sector: 'Bens Industriais', type: 'ACAO', basePriceCents: 4_350 },
  { ticker: 'EMBR3', name: 'Embraer ON', sector: 'Bens Industriais', type: 'ACAO', basePriceCents: 7_400 },
  { ticker: 'ABEV3', name: 'Ambev ON', sector: 'Consumo', type: 'ACAO', basePriceCents: 1_330 },
  { ticker: 'MGLU3', name: 'Magazine Luiza ON', sector: 'Varejo', type: 'ACAO', basePriceCents: 940 },
  { ticker: 'LREN3', name: 'Lojas Renner ON', sector: 'Varejo', type: 'ACAO', basePriceCents: 1_620 },
  { ticker: 'ELET3', name: 'Eletrobras ON', sector: 'Utilidade Pública', type: 'ACAO', basePriceCents: 4_480 },
  { ticker: 'TAEE11', name: 'Taesa Unit', sector: 'Utilidade Pública', type: 'ACAO', basePriceCents: 3_560 },
  { ticker: 'SBSP3', name: 'Sabesp ON', sector: 'Utilidade Pública', type: 'ACAO', basePriceCents: 10_900 },
  { ticker: 'RDOR3', name: "Rede D'Or ON", sector: 'Saúde', type: 'ACAO', basePriceCents: 3_290 },
  { ticker: 'TOTS3', name: 'Totvs ON', sector: 'Tecnologia', type: 'ACAO', basePriceCents: 4_010 },
  { ticker: 'VIVT3', name: 'Telefônica Brasil ON', sector: 'Telecomunicações', type: 'ACAO', basePriceCents: 5_470 },
  { ticker: 'HGLG11', name: 'CSHG Logística FII', sector: 'Fundos Imobiliários', type: 'FII', basePriceCents: 15_800 },
  { ticker: 'KNRI11', name: 'Kinea Renda Imobiliária FII', sector: 'Fundos Imobiliários', type: 'FII', basePriceCents: 14_200 },
  { ticker: 'MXRF11', name: 'Maxi Renda FII', sector: 'Fundos Imobiliários', type: 'FII', basePriceCents: 960 },
  { ticker: 'BOVA11', name: 'iShares Ibovespa ETF', sector: 'ETFs', type: 'ETF', basePriceCents: 13_100 },
  { ticker: 'IVVB11', name: 'iShares S&P 500 ETF', sector: 'ETFs', type: 'ETF', basePriceCents: 37_600 },
];

export const SECTORS = [...new Set(CATALOG.map((a) => a.sector))].sort();

/**
 * Indicadores de referência (não negociáveis): aparecem na faixa de cotações e no gráfico
 * de comparação. O valor é guardado em "centavos" para reaproveitar a mesma estrutura
 * (IBOV 128.540,12 pts → 12_854_012).
 */
export interface MarketIndex {
  ticker: string;
  name: string;
  /** símbolo no Yahoo Finance */
  yahoo: string;
  unit: 'pts' | 'BRL';
  basePriceCents: number;
}

export const INDEXES: MarketIndex[] = [
  { ticker: 'IBOV', name: 'Ibovespa', yahoo: '^BVSP', unit: 'pts', basePriceCents: 12_800_000 },
  { ticker: 'USDBRL', name: 'Dólar comercial', yahoo: 'BRL=X', unit: 'BRL', basePriceCents: 545 },
];

export const isIndex = (ticker: string) => INDEXES.some((i) => i.ticker === ticker);

/** Tickers da B3 (ações, units, FIIs, ETFs): 4 caracteres + 1 ou 2 dígitos. Ex.: PETR4, B3SA3, TAEE11. */
export const TICKER_RE = /^[A-Z0-9]{4}\d{1,2}$/;

/** Universo usado em "maiores altas e baixas": ativos líquidos do Ibovespa. */
export const MOVERS_UNIVERSE = [
  'PETR4', 'PETR3', 'VALE3', 'ITUB4', 'BBDC4', 'BBAS3', 'B3SA3', 'ABEV3', 'WEGE3', 'ELET3',
  'SUZB3', 'RENT3', 'GGBR4', 'PRIO3', 'RADL3', 'RDOR3', 'EQTL3', 'LREN3', 'MGLU3', 'EMBR3',
  'SBSP3', 'VIVT3', 'TOTS3', 'CSAN3', 'HAPV3', 'JBSS3', 'BPAC11', 'ITSA4', 'UGPA3', 'CMIG4',
  'CPLE6', 'KLBN11', 'BRFS3', 'CSNA3', 'USIM5', 'AZUL4', 'CYRE3', 'MRVE3', 'COGN3', 'TAEE11',
];

/** Setores do Yahoo (em inglês) → nomenclatura usada no Lastro. */
const SECTOR_PT: Record<string, string> = {
  'Financial Services': 'Financeiro',
  Energy: 'Energia',
  'Basic Materials': 'Mineração e Siderurgia',
  Industrials: 'Bens Industriais',
  'Consumer Defensive': 'Consumo',
  'Consumer Cyclical': 'Varejo',
  Utilities: 'Utilidade Pública',
  Healthcare: 'Saúde',
  Technology: 'Tecnologia',
  'Communication Services': 'Telecomunicações',
  'Real Estate': 'Imobiliário',
};

export function sectorFromYahoo(sector: string | undefined, type: CatalogAsset['type']): string {
  if (type === 'FII') return 'Fundos Imobiliários';
  if (type === 'ETF') return 'ETFs';
  return (sector && SECTOR_PT[sector]) || 'Outros';
}

/** Deduz o tipo do ativo (define a regra de IR) a partir do ticker e do nome. */
export function inferAssetType(ticker: string, name: string, quoteType?: string): CatalogAsset['type'] {
  if (quoteType === 'ETF' || /\b(ETF|ISHARES|CLASSE DE [IÍ]NDICE|FUNDO DE [IÍ]NDICE)\b/i.test(name)) return 'ETF';
  if (/11$/.test(ticker) && /(\bFII\b|IMOBILI[AÁ]RI|\bFDO\b.*\bIMOB|REAL ESTATE)/i.test(name)) return 'FII';
  return 'ACAO';
}
