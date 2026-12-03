import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Build do front: este arquivo fica em backend/{src,dist}/web/ → sobe 3 níveis até a raiz do repositório. */
export const DEFAULT_FRONTEND_DIST = resolve(__dirname, '..', '..', '..', 'frontend', 'dist');

/** Gerado pelo plugin `lastro-csp` do vite.config.ts: SECURITY_HEADERS + CSP com o hash do script inline. */
export const HEADERS_MANIFEST = '.security-headers.json';

export interface FrontendBuild {
  dir: string;
  indexHtml: string;
  /** Headers das páginas, exatamente os do vite.config.ts. */
  headers: Record<string, string>;
}

/**
 * Carrega o build do front, se existir. Sem index.html → null (a API sobe sozinha).
 * Com index.html mas sem o manifesto de headers → erro: o build é antigo ou incompleto,
 * e servir páginas sem a CSP seria pior que não subir.
 */
export function loadFrontend(dir = DEFAULT_FRONTEND_DIST): FrontendBuild | null {
  const indexHtml = join(dir, 'index.html');
  if (!existsSync(indexHtml)) return null;
  const manifest = join(dir, HEADERS_MANIFEST);
  if (!existsSync(manifest)) {
    throw new Error(`${manifest} não encontrado: refaça o build do front (npm --prefix frontend run build)`);
  }
  const headers = JSON.parse(readFileSync(manifest, 'utf8')) as Record<string, string>;
  if (!/default-src/.test(headers['Content-Security-Policy'] ?? '')) {
    throw new Error(`${manifest} sem Content-Security-Policy válida`);
  }
  return { dir, indexHtml, headers };
}

/** Rotas da API (prefixo global /api). */
export function isApiPath(path: string): boolean {
  return path === '/api' || path.startsWith('/api/');
}

/**
 * Fallback do React Router: GET/HEAD fora da API e sem extensão de arquivo recebem o index.html.
 * Arquivo inexistente (ex.: /assets/velho.js após um deploy) continua 404, em vez de HTML
 * com o MIME errado.
 */
export function shouldServeIndex(method: string, path: string): boolean {
  if (method !== 'GET' && method !== 'HEAD') return false;
  if (isApiPath(path)) return false;
  const last = path.slice(path.lastIndexOf('/') + 1);
  return !last.includes('.');
}

/** Assets com hash no nome podem ficar em cache para sempre; o resto (index.html) é revalidado. */
export function cacheControlFor(path: string): string {
  return path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
}
